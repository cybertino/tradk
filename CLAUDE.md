# Code style

- Separate logical blocks of code with a blank line: guard clauses / early
  returns, each `if` / loop / `switch`, groups of related declarations, and
  the final `return`. Don't write functions as one unbroken run of lines.
- Keep functions small: when a function handles several cases (e.g. one per
  type), move each case into its own named function.
- Generated code follows the same rule (e.g. migrations separate operations
  with a blank line).
