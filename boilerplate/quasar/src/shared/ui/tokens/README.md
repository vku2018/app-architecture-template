# Design Tokens

Design tokens for the Quasar boilerplate, following **Standard §2**.

## Structure

```
src/shared/ui/tokens/
├── tokens.json      # Source of truth (JSON format)
├── tokens.css       # CSS custom properties (auto-generated from JSON)
└── README.md        # This file
```

## Token Hierarchy

### Global Tokens
Raw values (hex codes, pixel values):
- `global.colors.*` - Brand colors (primary, secondary, accent, etc.)
- `global.spacing.*` - Spacing scale (xs, sm, md, lg, xl, xxl)
- `global.typography.*` - Font families, sizes, weights
- `global.breakpoints.*` - Responsive breakpoints
- `global.elevation.*` - Box shadows

### Alias Tokens
Semantic names that map to global tokens:
- `alias.colors.text.*` - Text colors (primary, secondary, disabled)
- `alias.colors.background.*` - Background colors (default, paper, surface)
- `alias.colors.border.*` - Border colors
- `alias.colors.interactive.*` - Interactive element colors
- `alias.spacing.*` - Semantic spacing (card, input, button, section)

### Component Tokens
Component-specific values:
- `component.button.*` - Button styles (bg, hover, borderRadius, padding)
- `component.input.*` - Input styles (border, borderRadius, padding)
- `component.card.*` - Card styles (borderRadius, padding, shadow)

## Usage

### In Vue Components (CSS)
```vue
<style scoped>
.my-component {
  color: var(--color-text-primary);
  background-color: var(--color-bg-paper);
  padding: var(--spacing-md);
  font-size: var(--font-size-md);
  box-shadow: var(--elevation-sm);
}
</style>
```

### In Quasar Components
```vue
<q-btn
  color="primary"
  :style="{
    padding: 'var(--button-padding-y) var(--button-padding-x)',
    borderRadius: 'var(--button-border-radius)'
  }"
/>
```

### In TypeScript
```typescript
// Import tokens as JSON
import tokens from '@/shared/ui/tokens/tokens.json'

const primaryColor = tokens.global.colors.primary.value
const spacingMd = tokens.global.spacing.md.value
```

## Adding New Tokens

1. Add to `tokens.json` in the appropriate section (global/alias/component)
2. Run token build script (future: `npm run tokens:build`)
3. Update this README with usage examples

## Dark Mode

Dark mode tokens are defined in `tokens.css` under `@media (prefers-color-scheme: dark)`.
To enable dark mode:

1. Override alias tokens in dark mode media query
2. Use semantic token names (e.g., `--color-bg-paper`) instead of global values
3. Test with browser dev tools → Rendering → Emulate CSS prefers-color-scheme: dark

## Standards Compliance

- ✅ **Standard §2**: All design tokens stored in `shared/ui/tokens/`
- ✅ **Global/Alias/Component hierarchy**: Implemented
- ✅ **CSS custom properties**: Generated for runtime use
- ✅ **JSON source**: Single source of truth for all tokens
- ✅ **Dark mode ready**: Alias tokens can be overridden

## Future Enhancements

- [ ] Token build script (JSON → CSS, SCSS, JS)
- [ ] Token documentation site (Storybook integration)
- [ ] Token visual regression tests
- [ ] Figma token sync (via Style Dictionary)
