/** Pure SaveToTable column-mapping helpers for AI Builder auto-map and validation. */

const SAVE_TO_TABLE_INPUT_TYPES = new Set([
  "TextInput",
  "Checkbox",
  "Toggle",
  "Dropdown",
  "DatePicker",
  "TimePicker",
  "Slider",
]);

const FIELD_SUFFIX_PATTERN = /(Field|Input|Control|Picker)$/i;

export interface SaveToTableFormField {
  key: string;
  codeName: string;
  type: string;
  label?: string;
}

export interface SaveToTableColumnMapping {
  formChildComponentKey: string;
  targetColumnName: string;
}

/** Collapses camelCase, spaces, and punctuation into a comparable snake identity. */
export function normalizeMappingIdentity(value: string): string {
  const withoutSuffix = value.replace(FIELD_SUFFIX_PATTERN, "");
  return withoutSuffix
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_")
    .toLocaleLowerCase("en-US");
}

/** Exact normalized matches only between form field codeName/label and table columns. */
export function autoMapFormFieldsToColumns(
  formFields: SaveToTableFormField[],
  columnNames: string[],
  excludedColumns: string[] = [],
): SaveToTableColumnMapping[] {
  const excluded = new Set(
    excludedColumns.map((name) => name.toLocaleLowerCase("en-US")),
  );
  const availableColumns = columnNames.filter(
    (name) => !excluded.has(name.toLocaleLowerCase("en-US")),
  );
  const columnsByIdentity = new Map<string, string[]>();
  for (const columnName of availableColumns) {
    const identity = normalizeMappingIdentity(columnName);
    if (!identity) continue;
    const existing = columnsByIdentity.get(identity) ?? [];
    existing.push(columnName);
    columnsByIdentity.set(identity, existing);
  }

  const usedColumns = new Set<string>();
  const usedFields = new Set<string>();
  const mappings: SaveToTableColumnMapping[] = [];

  for (const field of formFields) {
    if (!SAVE_TO_TABLE_INPUT_TYPES.has(field.type) || usedFields.has(field.key)) {
      continue;
    }
    const candidates = [
      normalizeMappingIdentity(field.codeName),
      field.label ? normalizeMappingIdentity(field.label) : "",
    ].filter((identity) => identity.length > 0);

    let matchedColumn: string | undefined;
    for (const identity of candidates) {
      const columns = columnsByIdentity.get(identity);
      if (!columns) continue;
      matchedColumn = columns.find((column) => !usedColumns.has(column));
      if (matchedColumn) break;
    }
    if (!matchedColumn) continue;

    usedColumns.add(matchedColumn);
    usedFields.add(field.key);
    mappings.push({
      formChildComponentKey: field.key,
      targetColumnName: matchedColumn,
    });
  }

  return mappings;
}

/** Returns whether a component type can be mapped as a SaveToTable form input. */
export function isSaveToTableMappableType(type: string): boolean {
  return SAVE_TO_TABLE_INPUT_TYPES.has(type);
}
