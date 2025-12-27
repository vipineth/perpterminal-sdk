---
description: Code style and commenting guidelines for this project
---

## Comments Policy

1. **Avoid unnecessary comments** - Code should be self-documenting. Only add comments when:
   - Explaining *why* something is done (not *what* it does)
   - Documenting complex algorithms or non-obvious logic
   - Providing context that isn't clear from the code itself

2. **Remove redundant comments** such as:
   - Comments that simply restate the code
   - Obvious comments like `// increment counter` or `// return value`
   - TODO comments that are no longer relevant

3. **Allowed comments**:
   - Section headers (e.g., `// ============ Info API ============`) for organizing large files
   - JSDoc/TSDoc for public APIs
   - Complex business logic explanations
   - Workarounds with issue references

## Switch Statement Scoping

When declaring variables inside `switch` cases, always wrap the case body in curly braces `{ }` to create proper block scope:

```typescript
// Bad - variables leak to other cases
case "example":
    const value = getData();
    return value;

// Good - properly scoped
case "example": {
    const value = getData();
    return value;
}
```
