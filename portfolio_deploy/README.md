Black & White Motion SVG Samples

Usage

- Copy the `img/*.svg` files into your project and embed with `<img src="img/lines.svg" />` or inline the SVG markup for CSS control.
- For playback control, use an `<object>` and reload its `data` attribute to restart SMIL/CSS animations (see `samples.html`).

Customization

- Colors: edit the top-level fills/strokes in each SVG (they use pure black/white to make switching easy).
- Timing: change `dur` attributes in `<animate>` or the CSS `animation-duration` values.
- Export: SVG files are standalone and scale cleanly; export PNG/WebP via your design tool if needed.

Integration tips

- Inline the SVG when you need to style or script parts of it from your page.
- Use `prefers-reduced-motion` media query to provide a static fallback for accessibility.

Examples

- See `samples.html` to preview and download the raw SVGs.

Hero integration

- The `img/hero.svg` file is a ready-made homepage header. Inline it when you want to style text or hook into the DOM. Example:

```html
<!-- inline the contents of img/hero.svg into your header -->
<header>
  <!-- paste SVG markup here so you can target elements with CSS/JS -->
  ...svg...
</header>
```

Accessibility

- Honor `prefers-reduced-motion` by disabling or simplifying animations for users who request it. For SVGs that use SMIL/CSS, provide a static fallback image or remove animation attributes when reduced motion is detected.
