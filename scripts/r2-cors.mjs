// Run manually with a bucket-scoped management credential, outside the app.
import { S3Client, PutBucketCorsCommand } from "@aws-sdk/client-s3";
import { z } from "zod";
const config = z
  .object({
    SITE_URL: z
      .url()
      .refine(
        (s) =>
          new URL(s).origin === s &&
          (s.startsWith("https://") || /^http:\/\/localhost:\d+$/.test(s)),
      ),
    R2_ENDPOINT: z
      .string()
      .regex(
        /^https:\/\/[a-f0-9]{32}(?:\.(eu|fedramp))?\.r2\.cloudflarestorage\.com\/?$/,
      ),
    R2_BUCKET: z.string().regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/),
    R2_ACCESS_KEY_ID: z.string().min(1),
    R2_SECRET_ACCESS_KEY: z.string().min(1),
  })
  .safeParse(process.env);
if (!config.success) throw new Error("Check SITE_URL and server R2 settings");
const env = config.data;
const rules = [
  {
    AllowedOrigins: [env.SITE_URL],
    AllowedMethods: ["PUT", "GET"],
    AllowedHeaders: ["Content-Type"],
    MaxAgeSeconds: 300,
  },
];
if (!process.argv.includes("--apply"))
  console.log(JSON.stringify(rules, null, 2));
else {
  const client = new S3Client({
    region: "auto",
    endpoint: env.R2_ENDPOINT,
    forcePathStyle: true,
    credentials: {
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    },
  });
  await client.send(
    new PutBucketCorsCommand({
      Bucket: env.R2_BUCKET,
      CORSConfiguration: { CORSRules: rules },
    }),
  );
}
