import { useEffect, useState } from 'react';

import { TextInput } from './TextInput.js';

/** How long to wait for the next letter before searching. */
const SEARCH_DELAY = 250;

export interface SearchInputProps {
  /** What the list is searched by now. */
  value: string;
  placeholder?: string;
  onSearch(text: string): void;
}

/** Searches while typing, for a list that a route searches. */
export function SearchInput({
  value,
  placeholder,
  onSearch,
}: SearchInputProps) {
  const [text, setText] = useState(value);
  const [searched, setSearched] = useState(value);

  // Also changed from outside, e.g. by going back
  if (value !== searched) {
    setSearched(value);
    setText(value);
  }

  useEffect(() => {
    if (text === value) {
      return undefined;
    }

    const timer = setTimeout(() => onSearch(text), SEARCH_DELAY);

    return () => clearTimeout(timer);
  }, [text, value, onSearch]);

  return (
    <TextInput
      label="Search"
      type="search"
      placeholder={placeholder}
      value={text}
      onChange={setText}
    />
  );
}
