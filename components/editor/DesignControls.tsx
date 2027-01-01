import { useState } from "react";
import {
  fonts,
  presets,
  variants,
  sizeLimits,
  type Section,
} from "../../features/invitation/schemas/template";
import type { SectionPatch } from "./state";
import { useEditor } from "./useEditor";
type Props = { section: Section; patch: (change: SectionPatch) => void };

function NumericInput({
  value,
  onChange,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  const [partial, setPartial] = useState<string | null>(null);
  return (
    <input
      {...props}
      type="number"
      value={partial ?? value}
      onBlur={() => setPartial(null)}
      onChange={(e) => {
        setPartial(e.target.validity.valid ? null : e.target.value);
        onChange?.(e);
      }}
    />
  );
}
export function StyleControls({ section, patch }: Props) {
  const { template, dispatch } = useEditor();
  const { style = {}, kind, variant } = section;
  const hasText = kind !== "gallery";
  const accent =
    ["names", "hero", "timeline", "envelope"].includes(kind) ||
    (["event", "venue"].includes(kind) &&
      !!(section.overrides?.address ?? template.content.address)) ||
    variant === "framed";
  function set(change: Section["style"]) {
    patch({ style: { ...style, ...change } });
  }
  const ink = template.theme.colors.ink;
  return (
    <>
      <h2>Variant</h2>
      <div className="styles">
        {variants
          .filter((v) => hasText || v !== "script")
          .map((v) => (
            <button
              key={v}
              aria-pressed={variant === v}
              onClick={() => patch({ variant: v })}
            >
              <span aria-hidden>Aa</span>
              {v}
            </button>
          ))}
      </div>
      <label className="ink">
        Background color
        <input
          type="color"
          value={style.background ?? "#ffffff"}
          onChange={(e) => set({ background: e.target.value })}
        />
      </label>
      {hasText && (
        <label className="ink">
          Text color
          <input
            type="color"
            value={style.ink ?? ink}
            onChange={(e) => set({ ink: e.target.value })}
          />
        </label>
      )}
      {accent && (
        <label className="ink">
          Accent color
          <input
            type="color"
            value={style.accent ?? style.ink ?? ink}
            onChange={(e) => set({ accent: e.target.value })}
          />
        </label>
      )}
      {hasText && (
        <>
          <label>
            Font family
            <select
              value={
                style.font ??
                template.theme.typography[
                  kind === "heading" ? "heading" : "body"
                ]
              }
              onChange={(e) =>
                set({ font: e.target.value as keyof typeof fonts })
              }
            >
              {Object.entries(fonts).map(([id, font]) => (
                <option key={id} value={id}>
                  {font.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Font size (px)
            <NumericInput
              {...sizeLimits}
              placeholder="Automatic"
              value={style.size ?? ""}
              onChange={(e) =>
                set({
                  size: e.target.value ? Number(e.target.value) : undefined,
                })
              }
            />
          </label>
          <label>
            Text alignment
            <select
              value={style.align ?? (kind === "timeline" ? "left" : "center")}
              onChange={(e) =>
                set({ align: e.target.value as typeof style.align })
              }
            >
              {["left", "center", "right"].map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <label>
        Section spacing (px)
        <NumericInput
          min={0}
          max={64}
          placeholder="Automatic"
          value={style.spacing ?? ""}
          onChange={(e) =>
            set({
              spacing: e.target.value ? Number(e.target.value) : undefined,
            })
          }
        />
      </label>
      <button
        className="add-section"
        onClick={() => patch({ style: undefined, variant: "classic" })}
      >
        Clear section style
      </button>
      {hasText && (
        <>
          <hr />
          <h2>Invitation theme</h2>
          <label className="ink">
            Default text color
            <input
              type="color"
              value={ink}
              onChange={(e) =>
                dispatch({
                  type: "theme",
                  theme: { ...template.theme, colors: { ink: e.target.value } },
                })
              }
            />
          </label>
        </>
      )}
    </>
  );
}

export function AnimationControls({ section, patch }: Props) {
  const { template } = useEditor();
  const motion = section.motion ?? {
    enabled: template.animation.effect !== "none",
    durationMs: template.animation.durationMs,
    preset: "rise",
  };
  function set(change: Partial<typeof motion>) {
    patch({ motion: { ...motion, ...change } });
  }
  return (
    <>
      <label className="switchline">
        <input
          type="checkbox"
          checked={motion.enabled}
          onChange={(e) => set({ enabled: e.target.checked })}
        />
        Enable animation
      </label>
      {motion.enabled && (
        <>
          <label>
            Animation preset
            <select
              value={motion.preset}
              onChange={(e) =>
                set({ preset: e.target.value as typeof motion.preset })
              }
            >
              {presets.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <label>
            Duration (ms)
            <NumericInput
              required
              min={100}
              max={10000}
              value={motion.durationMs}
              onChange={(e) => set({ durationMs: Number(e.target.value) })}
            />
          </label>
          <label className="delay">
            Animation delay <output>{section.delayMs / 1000} s</output>
            <input
              type="range"
              min={0}
              max={10000}
              step={100}
              value={section.delayMs}
              onChange={(e) =>
                patch({ delayMs: Number(e.target.value), motion })
              }
            />
          </label>
          <p className="field-note">
            Motion is skipped when reduced motion is enabled on the device.
          </p>
        </>
      )}
    </>
  );
}
