import { GoogleGenAI, type ImageContent } from "@google/genai";
import { lstat, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import sharp from "sharp";
import { z } from "zod";
import { decodeUpload } from "../../lib/media/image";
import { maxImageBytes } from "../../features/invitation/media/storage";
import { registry } from "../../features/invitation/templates/registry";
import { estimateUsd, prompts, schema, validate, type Task } from "./cases";
import { render } from "./render";

const root = ".wishora-ai";
const tasks = Object.keys(prompts) as Task[];
async function save(path: string, data: unknown) {
  await writeFile(path, JSON.stringify(data, null, 2) + "\n", { mode: 0o600 });
}
async function reference(name: string): Promise<ImageContent> {
  const path = join(root, "references", name + ".jpg");
  const stat = await lstat(path);
  if (!stat.isFile() || stat.size > maxImageBytes)
    throw new Error("invalid-photo");
  const data = await readFile(path);
  await decodeUpload(data, "image/jpeg", data.byteLength);
  const clean = await sharp(data)
    .autoOrient()
    .resize({
      width: 1600,
      height: 1600,
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: 92 })
    .toBuffer();
  return {
    type: "image",
    mime_type: "image/jpeg",
    data: clean.toString("base64"),
  };
}
async function evaluate(task: Task, dir: string) {
  const text = task === "content" || task === "config";
  const model = text
    ? process.env.WISHORA_AI_TEXT_MODEL
    : process.env.WISHORA_AI_IMAGE_MODEL;
  const apiKey = process.env.GEMINI_API_KEY;
  const photos =
    task === "couple"
      ? ["first", "second"]
      : task === "replace"
        ? ["source"]
        : [];
  const blocked: string[] = [];
  if (!apiKey?.trim()) blocked.push("GEMINI_API_KEY missing");
  if (!model || !/^gemini-[a-z0-9.-]{1,90}$/.test(model))
    blocked.push(
      "missing or invalid " +
        (text ? "WISHORA_AI_TEXT_MODEL" : "WISHORA_AI_IMAGE_MODEL"),
    );
  if (photos.length && !process.argv.includes("--authorized-photos"))
    blocked.push("reference permission not confirmed");
  for (const name of photos)
    if (
      !(
        await lstat(join(root, "references", name + ".jpg")).catch(() => null)
      )?.isFile()
    )
      blocked.push(name + ".jpg missing");
  const record: Record<string, unknown> = {
    task,
    at: new Date().toISOString(),
    model: blocked.some((b) => b.includes("MODEL")) ? null : model,
    providerMs: null,
    estimatedUsd: null,
    dimensions: null,
    status: "blocked",
    blocked,
  };
  let stage = "reference";
  try {
    if (blocked.length || !model || !apiKey) {
      process.exitCode = 2;
      return;
    }
    const images = await Promise.all(photos.map(reference));
    stage = "provider";
    const client = new GoogleGenAI({
      apiKey,
      enterprise: false,
      httpOptions: {
        apiVersion: "v1beta",
        baseUrl: "https://generativelanguage.googleapis.com",
      },
    });
    const format = text
      ? {
          type: "text" as const,
          mime_type: "application/json",
          schema: schema(task),
        }
      : {
          type: "image" as const,
          image_size: "1K",
          aspect_ratio: task === "decoration" ? "1:1" : "3:4",
          ...(task === "decoration"
            ? { background: "transparent", mime_type: "image/png" }
            : {}),
        };
    const start = performance.now();
    const response = await client.interactions
      .create(
        {
          model,
          store: false,
          input: [{ type: "text", text: prompts[task] }, ...images],
          response_format: format,
        },
        { timeout: 120000, maxRetries: 0 },
      )
      .finally(() => {
        record.providerMs = Math.round(performance.now() - start);
      });
    record.providerStatus = response.status;
    record.usage = response.usage;
    record.estimatedUsd = estimateUsd(model, response.usage);
    if (response.status !== "completed") throw new Error("provider-status");
    if (text) {
      stage = "json";
      const parsed: unknown = JSON.parse(response.output_text ?? "");
      stage = "validation";
      const template = validate(task, parsed);
      await save(
        join(dir, task + ".json"),
        task === "config" ? template : template.content,
      );
      stage = "render";
      await render(template, join(dir, task + "-preview.png"));
    } else {
      stage = "image";
      const data = response.output_image?.data;
      if (!data) throw new Error("missing-raster");
      const buffer = Buffer.from(data, "base64");
      const image = sharp(buffer, {
        limitInputPixels: 40000000,
        failOn: "warning",
      });
      const meta = await image.metadata();
      if (
        !["png", "jpeg", "webp"].includes(meta.format) ||
        (meta.pages ?? 1) !== 1
      )
        throw new Error("unsupported-raster");
      record.dimensions = { width: meta.width, height: meta.height };
      const transparent = meta.hasAlpha && !(await image.stats()).isOpaque;
      record.transparent = transparent;
      await image.png().toFile(join(dir, task + ".png"));
      if (task === "decoration" && !transparent)
        throw new Error("missing-alpha");
    }
    record.status = "complete";
  } catch (error) {
    record.status = "failed";
    record.stage = stage;
    if (error instanceof z.ZodError)
      record.validationFailures = error.issues.map((issue) => ({
        code: issue.code,
        path: issue.path,
      }));
    else if (stage === "provider") {
      // Provider messages can contain prompts, input data and credentials.
      const info = z
        .object({ status: z.number().optional(), code: z.number().optional() })
        .safeParse(error);
      record.providerError = {
        status: info.success
          ? (info.data.status ?? info.data.code ?? null)
          : null,
        kind: error instanceof Error ? error.name : "unknown",
      };
    } else if (
      error instanceof Error &&
      [
        "missing-alpha",
        "missing-raster",
        "unsupported-raster",
        "missing-required-sections",
      ].includes(error.message)
    )
      record.reason = error.message;
    process.exitCode = 1;
  } finally {
    await save(join(dir, task + "-report.json"), record);
    console.log(task, record.status, blocked.join("; "), record.stage ?? "");
  }
}
async function main() {
  if (process.env.NODE_ENV !== "development" || typeof window !== "undefined")
    throw new Error("development-only");
  const selection = process.argv[2] ?? "offline";
  if (!["offline", "all", ...tasks].includes(selection))
    throw new Error("unknown-task");
  process.umask(0o077);
  await mkdir(root, { recursive: true, mode: 0o700 });
  if (!(await lstat(root)).isDirectory()) throw new Error("unsafe-output");
  const dir = await mkdtemp(join(root, selection + "-"));
  console.log("Output", dir);
  if (selection === "offline") {
    for (const key of ["content", "config"] as const)
      await save(join(dir, key + "-schema.json"), schema(key));
    for (const template of registry.templates)
      await render(template, join(dir, template.metadata.id + ".png"));
    await save(join(dir, "report.json"), {
      source: "existing registry only",
      renders: registry.templates.length,
      providerCalls: 0,
    });
    console.log("Offline registry previews only. No provider calls.");
    return;
  }
  for (const task of tasks)
    if (selection === "all" || selection === task) await evaluate(task, dir);
}
main().catch((error) => {
  const reason = error instanceof Error ? error.message : "";
  console.error(
    ["development-only", "unknown-task", "unsafe-output"].includes(reason)
      ? reason
      : "Evaluation setup or local rendering failed",
  );
  process.exitCode = 1;
});
