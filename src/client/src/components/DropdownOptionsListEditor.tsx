import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { MAX_OPTION_VALUE_LENGTH } from "../utils/componentProps/dropdownUtils";

interface IDropdownOptionsListEditorProps {
  componentKey: string;
  options: Array<{ value: string }>;
  onChange: (options: Array<{ value: string }>) => void;
}

function DropdownOptionsListEditor({
  componentKey,
  options,
  onChange,
}: Readonly<IDropdownOptionsListEditorProps>) {
  const [focusOptionIndex, setFocusOptionIndex] = useState<number | null>(null);
  const optionInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const optionsListRef = useRef<HTMLDivElement | null>(null);
  const previousOptionCountRef = useRef(options.length);

  useEffect(() => {
    if (focusOptionIndex === null) {
      return;
    }

    const input = optionInputRefs.current[focusOptionIndex];
    if (input) {
      input.focus();
      input.select();
    }
    setFocusOptionIndex(null);
  }, [focusOptionIndex, options.length]);

  useEffect(() => {
    if (options.length > previousOptionCountRef.current) {
      requestAnimationFrame(() => {
        const lastItem = optionsListRef.current?.lastElementChild as HTMLElement | null;
        lastItem?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      });
    }
    previousOptionCountRef.current = options.length;
  }, [options.length]);

  function commitOptions(nextOptions: Array<{ value: string }>, focusIndex?: number) {
    onChange(nextOptions);
    if (focusIndex !== undefined) {
      setFocusOptionIndex(focusIndex);
    }
  }

  function changeOptionValue(index: number, value: string) {
    commitOptions(options.map((option, optionIndex) =>
      optionIndex === index ? { value } : option,
    ));
  }

  function addOption(insertIndex = options.length) {
    commitOptions([
      ...options.slice(0, insertIndex),
      { value: "" },
      ...options.slice(insertIndex),
    ], insertIndex);
  }

  function removeOption(index: number) {
    commitOptions(options.filter((_, optionIndex) => optionIndex !== index));
  }

  function handleOptionKeyDown(
    event: KeyboardEvent<HTMLInputElement>,
    index: number,
  ) {
    if (event.key === "Enter") {
      event.preventDefault();
      addOption(index + 1);
      return;
    }

    if (
      event.key === "Backspace" &&
      event.currentTarget.value.length === 0 &&
      options.length > 1
    ) {
      event.preventDefault();
      commitOptions(
        options.filter((_, optionIndex) => optionIndex !== index),
        Math.max(index - 1, 0),
      );
    }
  }

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <Label>Options</Label>
        <Button
          type="button"
          size="sm"
          className="h-7 px-2.5 text-xs"
          onClick={() => addOption()}
        >
          Add Item
        </Button>
      </div>
      <div
        ref={optionsListRef}
        className="max-h-52 divide-y divide-border overflow-y-auto rounded-md bg-muted"
        role="list"
        aria-label="Dropdown options"
      >
        {options.map((option, index) => (
          <div
            key={`${componentKey}-option-${index}`}
            className="flex items-center gap-1 px-2 py-1"
            role="listitem"
          >
            <Input
              ref={(element) => {
                optionInputRefs.current[index] = element;
              }}
              type="text"
              aria-label={`Option ${index + 1}`}
              placeholder="Value"
              maxLength={MAX_OPTION_VALUE_LENGTH}
              value={option.value}
              onChange={(event) => changeOptionValue(index, event.target.value)}
              onKeyDown={(event) => handleOptionKeyDown(event, index)}
              className="border-0 bg-transparent shadow-none focus-visible:ring-0"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="shrink-0 text-destructive hover:bg-transparent hover:text-destructive"
              onClick={() => removeOption(index)}
              aria-label={`Remove Option ${index + 1}`}
            >
              ×
            </Button>
          </div>
        ))}
        {options.length === 0 && (
          <p className="px-3 py-3 text-center text-xs text-muted-foreground">
            No items yet
          </p>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Press Enter to add another option.
      </p>
    </div>
  );
}

export default DropdownOptionsListEditor;
