/** Server-side BuildSql placeholder sync matching the client editor rules. */

const BUILD_SQL_TOKEN_PATTERN = /\{([A-Za-z_][A-Za-z0-9_]*)\}/g;

export type AiBuilderWorkflowValueType =
  | "string"
  | "number"
  | "boolean"
  | "date"
  | "datetime"
  | "unknown";

export type AiBuilderBuildSqlFormatHint =
  | "raw"
  | "sqlStringLiteral"
  | "sqlIdentifier"
  | "dateLiteral";

export interface AiBuilderBuildSqlPlaceholder {
  token: string;
  componentKey: string;
  valueType: AiBuilderWorkflowValueType;
  formatHint?: AiBuilderBuildSqlFormatHint;
}

export interface AiBuilderPlaceholderComponent {
  key: string;
  codeName: string;
  type: string;
}

/** Extracts unique `{token}` placeholders from a SQL template. */
export function parseBuildSqlTokens(sqlTemplate: string): string[] {
  const tokens: string[] = [];
  const seen = new Set<string>();
  for (const match of sqlTemplate.matchAll(BUILD_SQL_TOKEN_PATTERN)) {
    const token = match[1];
    if (!token || seen.has(token)) continue;
    seen.add(token);
    tokens.push(token);
  }
  return tokens;
}

/** Infers workflow value type from a component type. */
export function inferWorkflowValueType(componentType: string): AiBuilderWorkflowValueType {
  switch (componentType) {
    case "Checkbox":
    case "Toggle":
      return "boolean";
    case "Slider":
      return "number";
    case "DatePicker":
      return "date";
    case "TimePicker":
      return "datetime";
    case "TextInput":
    case "Dropdown":
    case "FileUpload":
      return "string";
    default:
      return "unknown";
  }
}

/** Infers BuildSql format hint from a component type. */
export function inferBuildSqlFormatHint(componentType: string): AiBuilderBuildSqlFormatHint {
  switch (componentType) {
    case "DatePicker":
      return "dateLiteral";
    case "TextInput":
    case "Dropdown":
    case "TimePicker":
    case "FileUpload":
      return "sqlStringLiteral";
    default:
      return "raw";
  }
}

/**
 * Ensures every template token has a placeholder resolved to a component.
 * Throws when a token cannot be matched to a known component codeName/key.
 */
export function synchronizeBuildSqlPlaceholders(
  sqlTemplate: string,
  existingPlaceholders: AiBuilderBuildSqlPlaceholder[],
  components: AiBuilderPlaceholderComponent[],
): AiBuilderBuildSqlPlaceholder[] {
  const byCodeName = new Map(
    components.map((component) => [component.codeName.toLocaleLowerCase("en-US"), component]),
  );
  const byKey = new Map(components.map((component) => [component.key, component]));
  const existingByToken = new Map(
    existingPlaceholders.map((placeholder) => [placeholder.token, placeholder]),
  );
  const tokens = parseBuildSqlTokens(sqlTemplate);
  const unresolved: string[] = [];

  const synchronized = tokens.map((token) => {
    const existing = existingByToken.get(token);
    const fromExistingKey = existing
      ? byKey.get(existing.componentKey) ?? byCodeName.get(existing.componentKey.toLocaleLowerCase("en-US"))
      : undefined;
    const fromToken = byCodeName.get(token.toLocaleLowerCase("en-US"));
    const matched = fromExistingKey ?? fromToken;
    if (!matched) {
      unresolved.push(token);
      return {
        token,
        componentKey: existing?.componentKey ?? token,
        valueType: existing?.valueType ?? "unknown",
        ...(existing?.formatHint === undefined ? {} : { formatHint: existing.formatHint }),
      } satisfies AiBuilderBuildSqlPlaceholder;
    }
    return {
      token,
      componentKey: matched.key,
      valueType: inferWorkflowValueType(matched.type),
      formatHint: inferBuildSqlFormatHint(matched.type),
    } satisfies AiBuilderBuildSqlPlaceholder;
  });

  if (unresolved.length > 0) {
    throw new Error(
      `BuildSql template tokens could not be resolved to components: ${unresolved
        .map((token) => `{${token}}`)
        .join(", ")}. Pass placeholdersJson with matching componentCodeName values or rename fields to match the tokens.`,
    );
  }

  return synchronized;
}

/** Returns template tokens that are missing from the placeholders array. */
export function findUncoveredBuildSqlTokens(
  sqlTemplate: string,
  placeholders: Array<{ token?: unknown }>,
): string[] {
  const covered = new Set(
    placeholders
      .map((placeholder) => (typeof placeholder.token === "string" ? placeholder.token : ""))
      .filter((token) => token.length > 0),
  );
  return parseBuildSqlTokens(sqlTemplate).filter((token) => !covered.has(token));
}
