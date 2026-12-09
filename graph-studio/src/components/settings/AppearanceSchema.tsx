import { useId, useRef, useState } from "react";
import { getGraphChartLabel, type GraphChartType } from "../../graph/types";
import { getAppearanceSchema } from "../../schema/appearance/schema";
import { type ChartStyle } from "../../schema/appearance/styles";
import { updateAppearanceSchemaValue } from "../../schema/styleProtocol";
import ProtocolSchema from "./ProtocolSchema";

export default function AppearanceSchema({
  chartType,
  style,
  onChange,
  styleReference,
}: {
  chartType: GraphChartType;
  style: ChartStyle;
  onChange: (style: ChartStyle) => void;
  styleReference?: string;
}) {
  const schema = getAppearanceSchema(chartType, style);
  return (
    <div className="appearance-schema-view">
      {styleReference && (
        <p>
          <code>metadata.style: {styleReference}</code>
        </p>
      )}
      <ProtocolSchema
        label={`${getGraphChartLabel(chartType)} appearance`}
        fields={schema.fields}
        value={schema.example}
        fileName={`${chartType}.style.json`}
        valueHeading="Current value"
        allowDownload={false}
        renderValue={(field) => {
          const entry = schema.entries.get(field.path);
          if (!entry?.editable)
            return <code>{entry && typeof entry.value !== "object" ? JSON.stringify(entry.value) : "—"}</code>;
          return (
            <SchemaValueEditor
              key={`${field.path}:${JSON.stringify(entry.value)}`}
              path={field.path}
              value={entry.value}
              options={field.definition?.enum?.map(String)}
              onCommit={(value) => {
                const next = updateAppearanceSchemaValue(chartType, style, field.path, value);
                onChange(next);
                return getAppearanceSchema(chartType, next).entries.get(field.path)?.value;
              }}
            />
          );
        }}
      />
    </div>
  );
}

export function SchemaValueEditor({
  path,
  value,
  options,
  onCommit,
}: {
  path: string;
  value: unknown;
  options?: string[];
  onCommit: (value: unknown) => unknown;
}) {
  const source = typeof value === "string" ? value : JSON.stringify(value);
  const [draft, setDraft] = useState(source);
  const [error, setError] = useState("");
  const errorId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const commit = () => {
    if (draft === source) {
      setError("");
      return;
    }
    try {
      const parsed = typeof value === "string" ? draft : JSON.parse(draft);
      const saved = onCommit(parsed);
      setDraft(typeof saved === "string" ? saved : JSON.stringify(saved));
      setError("");
      dialog.current?.close();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Invalid value.");
    }
  };
  const multiline =
    path === "style.appearance.css" ||
    (Array.isArray(value) && (path.startsWith("style.spatial.") || path === "style.sankey.nodes"));
  if (multiline) {
    const label = path === "style.appearance.css" ? "Edit CSS" : `Edit ${path.split(".").at(-1)} JSON`;
    return (
      <>
        <button type="button" className="schema-edit-code" onClick={() => dialog.current?.showModal()}>
          {label}…
        </button>
        <dialog
          ref={dialog}
          className="schema-code-dialog"
          aria-label={label}
          onKeyDown={(event) => event.stopPropagation()}
          onCancel={() => {
            setDraft(source);
            setError("");
          }}
        >
          <h3>{label}</h3>
          <textarea
            aria-label={label}
            value={draft}
            spellCheck={false}
            onChange={(event) => setDraft(event.target.value)}
          />
          {error && <p role="alert">{error}</p>}
          <div className="schema-code-dialog-actions">
            <button
              type="button"
              onClick={() => {
                setDraft(source);
                setError("");
                dialog.current?.close();
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (draft === source) dialog.current?.close();
                else commit();
              }}
            >
              Apply
            </button>
          </div>
        </dialog>
      </>
    );
  }
  if (typeof value === "boolean")
    return (
      <button
        type="button"
        role="switch"
        className="schema-value-switch"
        aria-label={path}
        aria-checked={value}
        onClick={() => onCommit(!value)}
      />
    );
  if (options)
    return (
      <select
        className="schema-value-input"
        aria-label={path}
        value={String(value)}
        onChange={(event) => onCommit(event.target.value)}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  return (
    <div className="schema-value-editor">
      <input
        className="schema-value-input"
        aria-label={path}
        value={draft}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => {
          setDraft(event.target.value);
          setError("");
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
          }
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            setDraft(source);
            setError("");
          }
        }}
      />
      {error && (
        <span id={errorId} role="alert" className="schema-value-error">
          {error}
        </span>
      )}
    </div>
  );
}
