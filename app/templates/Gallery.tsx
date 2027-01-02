"use client";
import {
  occasions as labels,
  type Occasion,
} from "../../features/invitation/schemas/occasions";
import Link from "next/link";
import { useState } from "react";
import type { catalog } from "../../lib/supabase/catalog";
import { Invitation } from "../../features/invitation/engine/renderer";
export function Gallery({
  items,
}: {
  items: Awaited<ReturnType<typeof catalog>>;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const occasions = Array.from(
    new Set(items.map(({ template }) => template.occasion)),
  );
  const matches = items.filter(
    ({ template, description }) =>
      (!category || category === template.occasion) &&
      [template.metadata.title, labels[template.occasion], description]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <>
      <div
        role="search"
        className="flex flex-wrap gap-3 justify-center items-center mt-9"
      >
        <input
          type="search"
          className="rounded-full border border-stone-300 px-5 py-3 w-full sm:w-80 bg-white"
          placeholder="Search templates"
          aria-label="Search templates"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {["", ...occasions].map((value) => (
          <button
            key={value}
            className="rounded-full px-5 py-3 border border-stone-300 aria-pressed:bg-[#315749] aria-pressed:text-white"
            aria-pressed={category === value}
            onClick={() => setCategory(value)}
          >
            {value ? labels[value as Occasion] : "All occasions"}
          </button>
        ))}
      </div>
      <p role="status" className="text-center my-6 text-sm">
        {!items.length
          ? "No templates are available right now."
          : matches.length
            ? matches.length + (matches.length === 1 ? " design" : " designs")
            : "No templates match your search."}
      </p>
      {!matches.length && items.length > 0 && (
        <button
          className="block mx-auto underline"
          onClick={() => {
            setSearch("");
            setCategory("");
          }}
        >
          Clear filters
        </button>
      )}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
        {matches.map(({ template, premium }) => (
          <Link
            key={template.metadata.id}
            href={"/templates/" + template.metadata.id}
            className="group rounded-xl"
            aria-label={"Preview " + template.metadata.title}
          >
            <div
              className="design p-5 rounded-2xl bg-[#f2efe6] group-hover:bg-[#e3e9df]"
              inert
            >
              <Invitation template={template} />
            </div>
            <div className="flex justify-between items-center mt-4">
              <h2 className="text-3xl group-hover:underline">
                {template.metadata.title}
              </h2>
              <span className="rounded-full text-xs bg-[#e8eee6] px-3 py-1">
                {premium ? "Premium" : "Free"}
              </span>
            </div>
            <p className="capitalize text-sm mt-1">
              {labels[template.occasion]} · Preview →
            </p>
          </Link>
        ))}
      </div>
    </>
  );
}
