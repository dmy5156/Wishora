import { GalleryEditor } from "./GalleryEditor";
import { useEditor } from "./useEditor";
import {
  sectionData,
  type Section,
  type InvitationContent,
} from "../../features/invitation/schemas/template";

const zones = ["UTC", ...Intl.supportedValuesOf("timeZone")];
export function ContentExtras({ section }: { section: Section }) {
  const { details, dispatch } = useEditor();
  const data = sectionData(details, section);
  function change(
    values: Partial<
      Pick<
        InvitationContent,
        "photos" | "story" | "time" | "timeZone" | "columns" | "showSeconds"
      >
    >,
  ) {
    dispatch({ type: "content", id: section.id, change: values });
  }
  if (["date", "event", "countdown"].includes(section.kind)) {
    return (
      <>
        <label>
          Event time
          <input
            type="time"
            value={data.time ?? ""}
            onChange={(e) =>
              change({
                time: e.target.value || undefined,
                timeZone: e.target.value ? (data.timeZone ?? "UTC") : undefined,
              })
            }
          />
        </label>
        <label>
          Timezone
          <select
            value={data.timeZone ?? "UTC"}
            disabled={!data.time}
            onChange={(e) => change({ timeZone: e.target.value })}
          >
            {data.timeZone && !zones.includes(data.timeZone) && (
              <option>{data.timeZone}</option>
            )}
            {zones.map((zone) => (
              <option key={zone}>{zone}</option>
            ))}
          </select>
        </label>
        {!data.time && (
          <p className="field-note">
            Without a time, the event starts at midnight UTC.
          </p>
        )}
        {section.kind === "countdown" && (
          <label className="switchline">
            <input
              type="checkbox"
              checked={data.showSeconds ?? true}
              onChange={(e) => change({ showSeconds: e.target.checked })}
            />
            Show seconds
          </label>
        )}
      </>
    );
  }
  if (section.kind === "gallery") {
    const photos = data.photos ?? [];
    return (
      <>
        <label>
          Columns
          <select
            value={data.columns ?? 2}
            onChange={(e) => change({ columns: Number(e.target.value) })}
          >
            {[1, 2, 3, 4].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <GalleryEditor
          photos={photos}
          change={(photos) => change({ photos })}
        />
      </>
    );
  }
  if (section.kind === "timeline") {
    const story = data.story ?? [];
    return (
      <>
        {story.map((item, i) => (
          <fieldset key={i}>
            <legend>Moment {i + 1}</legend>
            <label>
              Milestone
              <input
                maxLength={80}
                value={item.label}
                onChange={(e) =>
                  change({
                    story: story.with(i, { ...item, label: e.target.value }),
                  })
                }
              />
            </label>
            <label>
              Description
              <textarea
                rows={3}
                maxLength={400}
                value={item.description}
                onChange={(e) =>
                  change({
                    story: story.with(i, {
                      ...item,
                      description: e.target.value,
                    }),
                  })
                }
              />
            </label>
            <button
              onClick={() => change({ story: story.filter((_, j) => j !== i) })}
            >
              Remove moment
            </button>
          </fieldset>
        ))}
        <button
          className="add-section"
          disabled={story.length >= 30}
          onClick={() =>
            change({
              story: [
                ...story,
                { label: "Our story", description: "A moment to remember" },
              ],
            })
          }
        >
          + Add moment
        </button>
      </>
    );
  }
  return null;
}
