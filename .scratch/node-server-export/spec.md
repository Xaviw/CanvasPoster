# Node.js 服务端导出 Poster

Label: ready-for-agent

## Problem Statement

CanvasPoster 已支持浏览器、小程序和显式注入平台适配器的通用入口，但 Node.js 使用者仍需自行选择 Canvas 实现、连接图片与字体能力，并处理图片编码。服务端无法用一个受支持的公共入口稳定地把配置式元素绘制为可直接用于 HTTP 响应、对象存储或文件持久化的图片数据。

## Solution

提供独立的 Node.js 公共入口，以 `@napi-rs/canvas` 作为唯一官方支持的 Canvas 后端。使用者显式创建 Canvas，通过带默认 Node.js 绘制能力的 `CanvasPoster` 绘制，再异步导出 PNG 或 JPEG `Buffer`。服务端导出采用严格资源失败语义，同时保持 Web 与小程序现有行为不变。

## User Stories

1. As a Node.js service developer, I want an official Node.js entry, so that I do not need to design my own platform adapter.
2. As a Node.js service developer, I want to create a Canvas with explicit dimensions, so that each Poster has a predictable output size.
3. As a Node.js service developer, I want to reuse the existing `CanvasPoster` drawing model, so that server rendering uses the same configuration concepts as client rendering.
4. As a Node.js service developer, I want to receive a `Buffer`, so that I can send it in an HTTP response without temporary files.
5. As a Node.js service developer, I want to receive a `Buffer`, so that I can upload it directly to object storage.
6. As a Node.js service developer, I want file persistence to remain my responsibility, so that the library does not impose path, overwrite, or cleanup policies.
7. As a Node.js service developer, I want PNG to be the default format, so that lossless output requires no options.
8. As a Node.js service developer, I want JPEG output with a normalized quality value, so that I can trade file size for image quality.
9. As a Node.js service developer, I want invalid export options to fail explicitly, so that configuration mistakes do not silently change output.
10. As a Node.js service developer, I want image and font loading failures to reject the draw operation, so that I never publish a knowingly incomplete Poster.
11. As an existing Web user, I want resource failures to retain their current tolerant behavior, so that Node.js support does not introduce a client regression.
12. As an existing mini program user, I want resource failures to retain their current tolerant behavior, so that Node.js support does not introduce a host regression.
13. As a Node.js service developer, I want local image paths, Data URLs, trusted remote URLs, and SVG strings to work as image sources, so that common service assets remain usable.
14. As a Node.js service developer, I want image sources to keep the existing string contract, so that shared element configuration does not become platform-generic solely for binary input.
15. As a Node.js service developer, I want local font files to be registerable through existing text configuration, so that server text rendering can use application fonts.
16. As a Node.js service developer, I want system fonts to remain usable when no font source is supplied, so that simple Posters do not require bundled font files.
17. As a Node.js service developer, I want conflicting mappings from one font family to different files to fail, so that concurrent requests cannot make font selection order-dependent.
18. As a Node.js service developer, I want relative resource paths resolved from the working directory, so that path behavior follows normal Node.js conventions.
19. As a Node.js service developer, I want DPR scaling to preserve logical layout while changing physical pixels, so that I can produce higher-resolution output without rewriting element coordinates.
20. As a Node.js service developer, I want Node.js to default to DPR 1, so that output dimensions do not depend on an absent device environment.
21. As a cross-platform application developer, I want configurations containing `onClick` to remain renderable on the server, so that I can reuse client Poster definitions.
22. As a cross-platform application developer, I want server rendering to ignore click handlers, so that Node.js does not invent an event system.
23. As a custom element author, I want custom elements and drawing commands to work through the Node.js `CanvasPoster`, so that extension behavior remains cross-platform.
24. As a TypeScript Node.js user, I want the Node.js declarations to compile without DOM libraries, so that server projects are not forced to include browser types.
25. As a CommonJS user, I want the Node.js entry to follow the package's existing dual-module publishing pattern, so that I can use `require` consistently with other entries.
26. As an ESM user, I want the Node.js entry to follow the package's existing dual-module publishing pattern, so that I can use `import` consistently with other entries.
27. As a Web or mini program user, I want the native Canvas backend to remain uninstalled unless I opt into Node.js support, so that client-only installations do not carry native binary cost.
28. As a Node.js user, I want the officially supported backend named explicitly, so that installation and deployment behavior are predictable.
29. As a Node.js user, I want asynchronous image encoding, so that high-resolution exports do not synchronously block the event loop.
30. As a Node.js user, I want one Canvas and Poster instance per export to be the documented lifecycle, so that concurrent work does not share mutable drawing state.
31. As a service operator, I want a fixed font set and locked dependency version to produce repeatable results in one environment, so that deployments can be validated reliably.
32. As a cross-platform user, I want shared drawing and layout semantics without a false pixel-parity promise, so that backend-specific rasterization differences are expected rather than treated as defects.
33. As a package maintainer, I want real native integration coverage, so that the official Node.js support cannot pass solely against mocks.
34. As a package maintainer, I want existing Web and mini program suites to remain green, so that the new entry does not leak Node.js behavior into client platforms.

## Implementation Decisions

- Add a `./node` package subpath with ESM, CommonJS, and declaration outputs matching the existing publishing pattern.
- Keep the existing minimum runtime requirement of Node.js 20.19.0.
- Use `@napi-rs/canvas` as the only officially supported Node.js Canvas backend.
- Declare `@napi-rs/canvas` as an optional peer dependency compatible with `^1.0.2`; pin development and integration testing to exactly `1.0.2`.
- Keep the project as one package. Do not create a separate Node.js companion package.
- Limit the new runtime API to `CanvasPoster`, `createCanvas`, and `exportCanvas`.
- Limit the new public types to `NodeCanvas`, `NodePosterOptions`, and `NodeExportOptions`.
- Do not re-export the backend's full API or public Node.js adapter factories.
- Require a Canvas node in `NodePosterOptions`; Node.js does not accept selector strings.
- Inject the official drawing behavior inside the Node.js `CanvasPoster`; custom backends continue to use the generic entry.
- Preserve custom elements and drawing commands through the existing core flow.
- Permit shared element configurations to contain `onClick`, but never invoke click handlers in Node.js.
- Document one Canvas and one `CanvasPoster` instance per service export. Do not add automatic clearing or pooling.
- Default Node.js DPR to 1 and retain the existing rule that DPR scales physical pixels without changing logical layout dimensions.
- Keep `PosterImage.src` as a string. Do not generalize shared element types for `Buffer`, `Uint8Array`, or streams.
- Treat Poster configurations as trusted application input. URL allowlists, SSRF controls, request timeouts, download size limits, and other trust-boundary validation belong to the calling service.
- Support local paths, Data URLs, trusted HTTP(S) URLs, and SVG strings through the backend's string image source behavior.
- Resolve relative image and font paths from `process.cwd()`; preserve absolute paths.
- Support only local files in `fontFamilySrc`; do not download remote fonts while drawing.
- Allow system fonts when `fontFamilySrc` is absent.
- Maintain a process-level mapping from font family to normalized local path. Reuse identical mappings and fail when one family is mapped to a different path.
- Make image and explicit font loading failures reject Node.js `draw()` while retaining existing tolerant resource behavior in Web and mini program entries.
- Keep Node.js strict resource behavior fixed in the first release; do not add a public switch.
- Make `exportCanvas` return `Promise<Buffer>` and use the backend's asynchronous encoding ability.
- Support only `image/png` and `image/jpeg`; default to PNG.
- Accept JPEG quality only in the range `0 < quality <= 1`, defaulting to 1. Invalid types or qualities throw `TypeError`; PNG accepts but ignores quality.
- Do not write files, create temporary files, or add save-path options.
- Do not add a background option. PNG retains Canvas transparency; JPEG callers draw a background rectangle when required.
- Let Node.js produce the standard module-resolution error when the optional peer is absent; do not add a dynamic dependency loader.
- Preserve shared element and layout semantics across platforms, but do not promise pixel-identical output across rendering engines.

## Testing Decisions

- Use the public Node.js entry as the primary and highest runtime test seam. Tests create a real native Canvas, draw through `CanvasPoster`, and export through `exportCanvas`; they do not assert private adapter calls.
- Use a separate package-consumer type seam because declaration isolation cannot be verified through runtime behavior. Compile a Node.js consumer with Node types and an ES library set that excludes DOM declarations.
- Verify that the real Node.js entry creates a Canvas and completes a basic configured draw.
- Verify PNG and JPEG exports return Buffers with the expected file signatures.
- Verify default PNG behavior, JPEG quality acceptance, and runtime rejection of unsupported MIME types or invalid quality values.
- Verify DPR changes physical output dimensions while preserving logical drawing coordinates.
- Verify an invalid image source rejects Node.js drawing rather than returning a partial Poster.
- Verify an invalid explicit font path rejects Node.js drawing.
- Verify repeated registration of the same normalized family/path mapping succeeds and a conflicting path fails.
- Verify relative resource paths follow the process working directory without using remote network fixtures.
- Verify a shared configuration containing `onClick` renders without invoking the handler.
- Verify custom elements remain type-safe and render through the Node.js public entry.
- Verify ESM, CommonJS, and declaration artifacts for the Node.js subpath through the existing build and package checks.
- Verify client-only entry imports do not load or expose the Node.js backend.
- Keep all existing Web, mini program, platform adapter, element, and public consumer type tests passing.
- Do not use browser-versus-Node pixel snapshots as an acceptance criterion. Native integration tests assert stable public behavior and file structure, not backend-private rasterization details.
- Follow the existing platform adapter integration tests and package consumer type tests as prior art, while raising the Node.js runtime seam from mocks to the real native backend.

## Out of Scope

- A one-call `renderPoster()` convenience API.
- Direct `Buffer`, `Uint8Array`, `ArrayBuffer`, or stream image inputs.
- Remote font downloading.
- URL allowlists, SSRF prevention, network timeouts, redirect policies, or asset size limits.
- WebP, AVIF, PDF, SVG document export, Lottie, or other backend-specific capabilities.
- Synchronous export.
- Automatic file persistence, temporary file management, or overwrite policies.
- Automatic JPEG background compositing.
- Canvas or `CanvasPoster` pooling and cross-request instance reuse.
- A Node.js click or pointer event system.
- Public Node.js adapter factories or re-exporting the complete backend API.
- Custom friendly errors for a missing optional peer dependency.
- Node.js versions earlier than 20.19.0.
- Pixel-identical output between browser, mini program, and Node.js rendering engines.
- Changes to existing client resource-failure behavior.

## Further Notes

- “服务端导出” means drawing a Poster in Node.js and producing image data; it excludes browser downloads and saving to a mini program photo album.
- ADR-0002 records the backend selection, optional peer delivery, and process-level font constraints.
- ADR-0003 records the Node.js fail-fast resource policy and the preserved client behavior.
- ADR-0004 records the absence of a cross-engine pixel-parity guarantee.
- Applications requiring reproducible output should lock the resolved backend version and deploy the same font files across environments.
- The calling service remains responsible for validating untrusted Poster configuration before invoking CanvasPoster.
