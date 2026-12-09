/**
 * Preprocess Content
 * Orchestrates all preprocessing steps: filter, index, resolve links, copy attachments.
 */

import { isMainModule } from "./utils/is-main.js";
import fs from "fs-extra";
import path from "path";
import matter from "gray-matter";
import { fileURLToPath, pathToFileURL } from "url";
import { glob } from "glob";

import { readObsidianConfig } from "./utils/config-reader.js";
import {
  filterPublishableFiles,
  removeExcludedFiles,
} from "./utils/publish-filter.js";
import {
  loadSiteConfig,
  resolveSiteName,
} from "./utils/config-loader.js";
import {
  buildFileIndex,
  buildAttachmentIndex,
} from "./utils/file-index-builder.js";
import { resolveWikiLinks } from "./utils/wiki-link-resolver.js";
import { resolveMarkdownLinks } from "./utils/markdown-link-resolver.js";
import {
  resolveAttachments,
  copyAttachments,
  selectReferencedAttachments,
  extractFirstImage,
} from "./utils/attachment-resolver.js";
import {
  resolveFolderIndexTemplate,
  renderFolderIndexTemplate,
  folderDisplayName,
} from "./utils/folder-index-template.js";
import { handleTransclusions } from "./utils/transclusion-handler.js";
import { stripComments } from "./utils/comment-stripper.js";
import { stripLeadingTitleHeading, stripInlineMarkdown } from "./utils/title-deduplicator.js";
import { injectContainerRaw } from "./utils/inject-container-raw.js";
import { extractSettingsBlock } from "./utils/extract-settings-block.js";
import { getLastModifiedDate } from "./utils/git-date-extractor.js";
import { stripDatePrefix, resolveDatePrefixMode } from "./utils/date-prefix.js";
import { buildDateRedirects } from "./utils/date-redirects.js";
import { smartTitleCase } from "./utils/smart-title-case.js";
import { slugifyPath } from "./utils/slug-strategy.js";
import { extractTags, yamlTags, buildTagIndex } from "./utils/tag-extractor.js";
import { buildGraph } from "./utils/graph-builder.js";
import { resolveRedirect } from "./utils/redirect-resolver.js";
import {
  readBloobObjects,
  normalizeBloobObject,
  resolveIdentityKey,
  parseObjectImageField,
} from "./utils/bloob-objects-reader.js";
import { safeDecode } from "./utils/safe-decode.js";
import { extractExcerpt } from "./utils/page-excerpt.js";
import { pageShape, loadTemplateShapes, themeSupportsObjects, templateShapeLayout, shapeSettingsWithDefaults } from "./utils/template-shapes.js";
import { dropHausStampedKeys } from "./utils/haus-stamped.js";
import { catalogFields } from "./utils/catalog-fields.js";
import { cleanMarkdownForSharing } from "./utils/share-markdown.js";
import { resolveAttachmentPath } from "./utils/attachment-resolver.js";
import { isPageUnlisted, isInUnlistedFolder } from "./utils/unlisted-folders.js";
import { buildSeoDescription } from "./utils/seo-description.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

// Output directories per target
const OUTPUT_DIRS = {
  hugo: {
    content: path.join(ROOT_DIR, "hugo", "content"),
    static: path.join(ROOT_DIR, "hugo", "static"),
  },
  eleventy: {
    get content() { return process.env.SRC_DIR || path.join(ROOT_DIR, "src"); },
    get static() { return process.env.SRC_DIR || path.join(ROOT_DIR, "src"); },
  },
};

/**
 * Get the current build target (read at call time, not import time)
 */
function getBuildTarget() {
  return process.env.BUILD_TARGET || "eleventy";
}

/**
 * Normalize a calendar-date value to a plain `YYYY-MM-DD` string.
 * Date objects (from bare YAML dates) are read in UTC so the calendar date is
 * preserved; date-prefixed strings are truncated to the date portion; anything
 * else is returned unchanged.
 */
export function toDateOnly(v) {
  if (v instanceof Date && !isNaN(v)) {
    return v.toISOString().slice(0, 10);
  }
  if (typeof v === "string") {
    // Truncate a pure ISO timestamp to its date portion, but leave bare dates
    // and labelled forms ("2024-11-07, Written on" — melt/legacy) untouched.
    const m = v.trim().match(/^(\d{4}-\d{2}-\d{2})T[\d:.]+(?:Z|[+-]\d{2}:?\d{2})?$/);
    return m ? m[1] : v;
  }
  return v;
}

/**
 * Main preprocessing function.
 * @param {Object} options - Configuration options
 * @param {string} options.contentDir - Path to cloned content directory
 * @param {string} options.outputDir - Path to content output directory
 * @param {string} options.staticDir - Path to static assets directory
 * @returns {Object} Processing stats
 */
export async function preprocessContent({
  contentDir = path.join(ROOT_DIR, "content-source"),
  outputDir,
  staticDir,
  pageFilter,   // optional: relative path or filename — build only this one file
} = {}) {
  const BUILD_TARGET = getBuildTarget();
  outputDir = outputDir || OUTPUT_DIRS[BUILD_TARGET].content;
  staticDir = staticDir || OUTPUT_DIRS[BUILD_TARGET].static;
  console.log("\n========================================");
  console.log(`  PREPROCESSING CONTENT (target: ${BUILD_TARGET})`);
  console.log("========================================\n");

  const stats = {
    filesProcessed: 0,
    filesExcluded: 0,
    linksResolved: 0,
    linksBroken: 0,
    attachmentsCopied: 0,
    transclusions: 0,
    tagsExtracted: 0,
    gitDatesFound: 0,
    gitDatesMissing: 0,
  };

  // Collect detailed broken link info for validation report
  const brokenLinkDetails = [];

  // Collect page data for tag index (built after file loop)
  const allPageData = [];

  // Collect per-page outgoing links for graph.json (built after file loop)
  const perPageLinks = {};

  // Per-page card text (excerpt, date, tags) for collection post cards.
  // Build data only (_data/pagePreviews.json): kept out of graph.json, which is
  // public and fetched by every graph view.
  const pagePreviews = {};

  // Step 1: Read Obsidian config
  console.log("--- Step 1: Reading Obsidian config ---");
  const obsidianConfig = await readObsidianConfig(contentDir);

  // Load site config to get publish settings from _bloob-settings.md
  // This ensures blocklist_tag and publish_mode are always read from the vault,
  // not from env vars that may not be set (e.g. during `npm run dev:*`).
  const siteName = resolveSiteName();
  const siteConfig = await loadSiteConfig(siteName, { contentDir });
  // Template shapes (lib/visualizers/*/manifest.json "format": "template") are drawn by the engine.
  // Without their own layout.njk they only come alive on a theme with objects: true.
  const templateShapes = await loadTemplateShapes(path.join(ROOT_DIR, "lib/visualizers"));
  const themeHasObjects = themeSupportsObjects(siteConfig, ROOT_DIR);
  const publishOptions = {
    ...(siteConfig.content?.publish_mode && { publishMode: siteConfig.content.publish_mode }),
    ...(siteConfig.content?.blocklist_tag && { blocklistTag: siteConfig.content.blocklist_tag }),
    ...(siteConfig.content?.exclude_files && { excludeFiles: siteConfig.content.exclude_files }),
    ...(siteConfig.content?.status_field && { statusField: siteConfig.content.status_field }),
    ...(siteConfig.content?.publish_by_default !== undefined && { publishByDefault: siteConfig.content.publish_by_default }),
  };

  // unlisted_folders: every page inside them is unlisted. Warn about a folder that doesn't
  // exist, so a typo doesn't silently protect nothing.
  const unlistedFolders = siteConfig.unlisted_folders || [];
  for (const folder of unlistedFolders) {
    if (!(await fs.pathExists(path.join(contentDir, folder)))) {
      console.warn(`[process] ⚠️  unlisted_folders: "${folder}" does not exist in the vault`);
    }
  }

  // Step 2: Filter publishable files
  console.log("\n--- Step 2: Filtering publishable files ---");
  let { published, excluded, config: filterConfig } = await filterPublishableFiles(contentDir, publishOptions);
  stats.filesExcluded = excluded.length;

  // Single-page mode: build only one file for fast dev/visualizer testing
  if (pageFilter) {
    const needle = pageFilter.replace(/\\/g, "/").replace(/^\//, "");
    const needleBase = path.basename(needle, ".md");
    const match = published.find((f) => {
      const rel = f.relativePath.replace(/\\/g, "/");
      const relBase = path.basename(rel, ".md");
      return rel === needle || rel.endsWith("/" + needle) || relBase === needleBase;
    });
    if (match) {
      console.log(`\n[page-filter] ⚡ Single-page mode: ${match.relativePath}`);
      console.log(`[page-filter]    Skipping ${published.length - 1} other file(s).`);
      published = [match];
    } else {
      console.warn(`\n[page-filter] ⚠ '${pageFilter}' not found in published files — building all.`);
      console.warn(`[page-filter]   (File may be a draft or excluded by publish rules.)`);
    }
  }

  // Step 3: Build file index
  console.log("\n--- Step 3: Building file index ---");
  const slugStrategy = process.env.SLUG_STRATEGY || "slugify";
  // Date-prefixed filenames ("2026-06-24-my-post", "2026-06-24 My Post"):
  //   - the date always fills a missing date_created (universal, below)
  //   - url.date_prefix decides whether it stays in the URL: keep | strip (default)
  //   - url.date_redirect (on by default) redirects the other form of the URL
  const datePrefixSlugs = resolveDatePrefixMode(siteConfig.features) === "strip";
  const dateRedirectsOn = siteConfig.features?.date_redirects !== false;
  // In status_field mode, draft files are excluded from publishing but their URLs
  // are stable and should resolve when referenced via wiki-links (e.g. card-preview).
  // In blocklist/allowlist modes, excluded files are private and must not be indexed.
  const draftFiles = filterConfig.publishMode === "status_field"
    ? excluded.filter(f => f.isDraft)
    : [];
  const fileIndex = await buildFileIndex([...published, ...draftFiles], contentDir, { slugStrategy, stripDatePrefix: datePrefixSlugs });

  // Step 4: Build attachment index
  console.log("\n--- Step 4: Building attachment index ---");
  const attachmentIndex = await buildAttachmentIndex(
    contentDir,
    obsidianConfig.attachmentFolderPath,
  );

  // Step 4.5: Read bloob-objects registry (once per build)
  console.log("\n--- Step 4.5: Reading bloob-objects registry ---");
  const bloobObjectsRegistry = await readBloobObjects(contentDir);

  // Step 5: Clean and prepare output directories
  console.log("\n--- Step 5: Preparing output directories ---");

  // Clean all content .md files from a previous build (different site may have left stale files)
  const existingMdFiles = await glob("**/*.md", { cwd: outputDir, absolute: true }).catch(() => []);
  for (const f of existingMdFiles) {
    await fs.remove(f);
  }

  // Clean attachment files from previous build to prevent stale files from a different
  // site appearing in this build's output. Vault structure is now preserved in staticDir,
  // so we glob for all attachment extensions rather than just removing staticDir/media/.
  // Skip: media/optimized/ (image optimizer cache — intentionally persisted across builds),
  //       og/ (OG image cache), assets/ (theme assets written by assemble-src),
  //       favicon.png / apple-touch-icon.png (generated by assemble step — not vault files).
  const ATTACHMENT_CLEAN_IGNORE = [
    "media/optimized/**",
    "og/**",
    "assets/**",
    "favicon.png",
    "apple-touch-icon.png",
    // Preserve converted MP4s produced by optimize-gifs.js — without this,
    // they're deleted here and re-converted on every dev restart (no cache hit).
    "**/*.mp4",
    "**/*.webm",
  ];
  const attachmentExts = "jpg,jpeg,png,gif,webp,svg,pdf,html,mp4,webm";
  const staleAttachments = await glob(`**/*.{${attachmentExts}}`, {
    cwd: staticDir,
    absolute: true,
    ignore: ATTACHMENT_CLEAN_IGNORE,
  }).catch(() => []);
  for (const f of staleAttachments) await fs.remove(f);

  await fs.ensureDir(outputDir);
  console.log(`[prep] Output directory: ${outputDir}`);
  console.log(`[prep] Static directory: ${staticDir}`);

  // Step 6: Process each file
  console.log("\n--- Step 6: Processing markdown files ---");

  // Every marble the engine draws, for the bake (scripts/bake-marbles.js), listed or not.
  const marblePictures = [];
  // Notes that are published, by name: "copy markdown" keeps links only to these.
  const publishedSlugs = new Set(published.map((f) => path.basename(f.relativePath, ".md").toLowerCase()));
  for (const file of published) {
    console.log(`\n[process] ${file.relativePath}`);

    // Read file content
    const rawContent = await fs.readFile(file.path, "utf-8");
    const { data: authoredFrontmatter, content: body } = matter(rawContent);
    // Names only the haus may write (opened, fetched, date_postmarked, mark_*) never come from a note.
    const { frontmatter, dropped: stampedKeys } = dropHausStampedKeys(authoredFrontmatter);
    if (stampedKeys.length) console.warn(`[process] ignored haus-only keys: ${stampedKeys.join(", ")}`);

    // Process content through each resolver
    let processedContent = body;

    // 6a: Strip comments (Obsidian %% ... %% and HTML <!-- ... -->)
    processedContent = stripComments(processedContent);

    // 6b: Handle transclusions first (before other ![[]] patterns).
    // Markdown-link-style embeds — ![alt](page.md), written by Obsidian's
    // "Use [[Wikilinks]]: off" mode — are normalized inside the handler, so they
    // expand identically to ![[page]], nested embeds included.
    const currentFilename = path.basename(file.relativePath, ".md");
    const currentSlug = fileIndex.filenameLookup[currentFilename.toLowerCase()] || null;
    // Site-wide default from features.transclusion_indicators; per-page frontmatter overrides.
    const siteTransclusionIndicators = siteConfig.features?.transclusion_indicators ?? true;
    const showTransclusionIndicators = frontmatter.transclusion_indicators ?? siteTransclusionIndicators;
    const transclusionResult = handleTransclusions(processedContent, fileIndex, {
      sourceFile: currentSlug,
      showIndicators: showTransclusionIndicators,
    });
    processedContent = transclusionResult.content;
    stats.transclusions += transclusionResult.transclusions.length;

    // 6b.5: Capture the PRE-resolution raw of scene-nav blocks (before link resolution
    // rewrites note.md → /url/). Emitted as data-vis-raw-source so the scene-nav builder
    // can round-trip the authored, un-resolved refs. scene-nav only — inert for all other
    // shapes/sites (opener never gets _rawsource, container renderer emits nothing).
    processedContent = injectContainerRaw(processedContent, { attr: "_rawsource", onlyShape: "scene-nav" });

    // 6c: Resolve attachments (images, embeds, HTML files)
    const attachmentResult = resolveAttachments(
      processedContent,
      attachmentIndex,
      { sourceVaultPath: file.relativePath.replace(/\\/g, "/") },
    );
    processedContent = attachmentResult.content;
    stats.linksResolved += attachmentResult.resolved.length;
    stats.linksBroken += attachmentResult.broken.length;
    for (const b of attachmentResult.broken) {
      brokenLinkDetails.push({ source: file.relativePath, type: "attachment", target: b.original });
    }

    // 6d: Resolve wiki-links → plain markdown links (pills applied client-side by internal-links.js)
    const wikiLinkResult = resolveWikiLinks(processedContent, fileIndex);
    processedContent = wikiLinkResult.content;
    stats.linksResolved += wikiLinkResult.resolved.length;
    stats.linksBroken += wikiLinkResult.broken.length;
    for (const b of wikiLinkResult.broken) {
      brokenLinkDetails.push({ source: file.relativePath, type: "wiki-link", target: b.target });
    }

    // 6e: Resolve markdown links
    const mdLinkResult = resolveMarkdownLinks(processedContent, fileIndex);
    processedContent = mdLinkResult.content;
    stats.linksResolved += mdLinkResult.resolved.length;
    stats.linksBroken += mdLinkResult.broken.length;
    for (const b of mdLinkResult.broken) {
      brokenLinkDetails.push({ source: file.relativePath, type: "markdown-link", target: b.target });
    }

    // 6e.3: For file-scope shapes (bloob-shape: in frontmatter), extract the
    // ::: settings block before injectContainerRaw runs. The block is removed
    // from the body so it doesn't render as raw markdown or get _raw= injected.
    //
    // bloobShape   = explicitly declared shape (drives body rendering + settings extraction)
    // effectiveShape = bloobShape ?? site default (drives layout selection only)
    const bloobShape = frontmatter["bloob-shape"] || null;
    const effectiveShape = pageShape({
      bloobShape,
      defaultShape: siteConfig.default_shape,
      relativePath: file.relativePath,
      objects: themeHasObjects,
      templateShapes,
    });
    let shapeSettings = {};
    if (bloobShape) {
      const extracted = extractSettingsBlock(processedContent);
      shapeSettings = extracted.settings;
      processedContent = extracted.body;
    }

    // 6e.5: Inject data-vis-raw into ::: container blocks
    // Must run AFTER all link resolution (attachments, wiki-links, markdown-links)
    // so the raw content captured reflects resolved paths.
    // Must run BEFORE markdown-it (i.e. before Eleventy processes src/) so
    // markdownItContainer can emit it as a data-vis-raw HTML attribute.
    // This is what enables visualizer parser.js to be shared across Eleventy,
    // browser live preview, and future Obsidian plugin.
    processedContent = injectContainerRaw(processedContent);

    // 6e.6: File-scope shape rendering + layout selection.
    //
    // bloobShape    = explicitly declared in frontmatter — drives body rendering AND layout
    // effectiveShape = bloobShape ?? siteConfig.default_shape — drives layout selection only
    //
    // Body rendering (renderFilescope) only fires for explicitly declared shapes.
    // The default shape only influences which layout wraps the page.
    //
    // Two roles for the resolved shape name:
    //   a) Body renderer — shape has renderFilescope(settings, body) in its index.js.
    //      The returned HTML replaces the markdown body entirely.
    //   b) Layout shape — shape has no renderFilescope (or no index.js at all).
    //      Treated as a layout reference: layouts/[name].njk wraps the page as chrome.
    let bloobShapeLayout = null;
    if (effectiveShape && templateShapes.has(effectiveShape)) {
      bloobShapeLayout = templateShapeLayout(templateShapes.get(effectiveShape), { objects: themeHasObjects });
      if (bloobShapeLayout) console.log(`[shape] "${effectiveShape}" is drawn by the engine → ${bloobShapeLayout}`);
      // The shape's defaults first (its manifest `settings`), the page's ::: settings block over them.
      if (bloobShapeLayout) shapeSettings = shapeSettingsWithDefaults(templateShapes.get(effectiveShape), shapeSettings);
      else if (bloobShape) console.warn(`[shape] bloob-shape: "${effectiveShape}" needs a theme with objects — falling back to page.njk`);
    } else if (effectiveShape) {
      const shapePath = path.join(ROOT_DIR, "lib/visualizers", effectiveShape, "index.js");
      if (await fs.pathExists(shapePath)) {
        try {
          const mod = await import(pathToFileURL(shapePath).href);
          if (typeof mod.renderFilescope === "function") {
            if (bloobShape) {
              // Only render body for explicitly declared shapes
              console.log(`[shape] Rendering file-scope shape: ${effectiveShape}`);
              // The frontmatter rides along as a third argument for a shape that draws from it (the
              // letter's envelope); shapes that take two arguments are unaffected.
              processedContent = await mod.renderFilescope(shapeSettings, processedContent, { frontmatter });
            }
            // Default shape with renderFilescope: layout is handled via shapeManifestLayout below
          } else {
            // Module exists but no renderFilescope — treat as layout shape
            bloobShapeLayout = `layouts/${effectiveShape}.njk`;
            console.log(`[shape] "${effectiveShape}" has no renderFilescope — using as layout: ${bloobShapeLayout}`);
          }
        } catch (e) {
          console.warn(`[shape] Failed to load ${effectiveShape}: ${e.message}`);
        }
      } else {
        // No index.js — only treat as a layout shape if the visualizer folder exists.
        // An unknown name (e.g. bloob-shape: note or default_shape: marble with no folder yet)
        // falls back to page.njk — declaring a future shape name is safe.
        const shapeDirPath = path.join(ROOT_DIR, "lib/visualizers", effectiveShape);
        if (await fs.pathExists(shapeDirPath)) {
          bloobShapeLayout = `layouts/${effectiveShape}.njk`;
          console.log(`[shape] "${effectiveShape}" is a layout shape → ${bloobShapeLayout}`);
        } else if (bloobShape) {
          console.warn(`[shape] bloob-shape: "${effectiveShape}" not found in lib/visualizers/ — falling back to page.njk`);
        }
        // default_shape not yet in lib/visualizers/ — silent, just use page.njk
      }
    }

    // 6f: Extract and normalize tags from frontmatter + inline content
    const pageTags = extractTags(frontmatter, processedContent);
    if (pageTags.length > 0) {
      stats.tagsExtracted += pageTags.length;
    }

    // Build output frontmatter
    const pageInfo =
      fileIndex.pages[
        Object.keys(fileIndex.pages).find(
          (key) => fileIndex.pages[key].relativePath === file.relativePath,
        )
      ];

    // Get last modified date from git history
    const gitDate = getLastModifiedDate(file.path, contentDir);

    const pageTitle =
      pageInfo?.title ||
      frontmatter.title ||
      path.basename(file.relativePath, ".md");

    // Normalize visibility into a single internal flag that templates, layouts, and
    // eleventyComputed read: visibility: unlisted, website_status: unlisted, the #unlisted
    // tag, or living inside an unlisted_folders folder (which wins over the page's own YAML).
    const isUnlisted = isPageUnlisted({
      frontmatter,
      tags: pageTags,
      relativePath: file.relativePath,
      unlistedFolders,
    });

    // 6g: Collect outgoing links for graph data (wiki-links + markdown links).
    // unlisted pages are excluded entirely — they must not appear in graph.json
    // or any runtime visualizer. archived/public pages carry website_status for
    // visualizers that need to filter them from listings.
    if (pageInfo && !isUnlisted) {
      const outgoing = [
        ...wikiLinkResult.resolved.map((r) => r.url),
        ...mdLinkResult.resolved.map((r) => r.url),
      ];
      const fileDir = path.dirname(file.relativePath).replace(/\\/g, "/");
      perPageLinks[pageInfo.url] = {
        title: pageTitle,
        filename: path.basename(file.relativePath, ".md"),
        folder: fileDir === "." ? null : fileDir,
        outgoing,
        ...(frontmatter.website_status && { website_status: frontmatter.website_status }),
        ...(frontmatter.type && { content_type: frontmatter.type }),
      };
    }

    // 6h: Resolve the page's bloob identity. `bloob-shape` is the forward-facing key;
    // `bloob-type` / `bloob-object` remain accepted as legacy identity keys (they win when set).
    const bloobObject = normalizeBloobObject(resolveIdentityKey(frontmatter));

    // Resolve redirect frontmatter (supports bare URLs, [[wiki-links]], [text](url)).
    // Accept both `redirect:` and `Redirect:` (YAML is case-sensitive; vault authors may use either).
    const resolvedRedirect = resolveRedirect(
      frontmatter.redirect || frontmatter.Redirect,
      fileIndex,
    );

    const outputFrontmatter = {
      ...frontmatter,
      title: pageTitle,
      slug: pageInfo?.slug,
      ...(pageInfo?.slug && { slug_spaced: pageInfo.slug.replace(/-/g, " ") }),
      tags: pageTags,
      // The frontmatter's own tags (no inline #tags): the foot of the page shows these when the
      // site links inline tags in place (features.inline_tag_links).
      yaml_tags: yamlTags(frontmatter),
      ...(bloobObject && { bloob_object: bloobObject }),
      ...(resolvedRedirect && { redirect: resolvedRedirect }),
      ...(isUnlisted && { _bloob_unlisted: true }),
      // The title is a name made from the filename, not one the writer gave (the note then opens
      // without a heading; the tab, search and rooms still use the name).
      ...(pageInfo?.titleFromFilename && !frontmatter.title && { title_from_filename: true }),
      // Expose :::settings block values to layout templates (e.g. share_bar toggle in article shape)
      // (a shape drawn by the engine may bring default settings of its own, see 6e.6)
      ...((bloobShape || bloobShapeLayout) && Object.keys(shapeSettings).length > 0 && { shape_settings: shapeSettings }),
    };

    // Propagate redirect to graph node
    if (resolvedRedirect && pageInfo && perPageLinks[pageInfo.url]) {
      perPageLinks[pageInfo.url].redirect = resolvedRedirect;
    }

    // Store bloob icon path on graph node for use in pills and the connections graph.
    // - Specific image → resized icon at /assets/objects/bloob-icons/[type]-icon.png
    // - "default"      → /favicon.png (site's own favicon as fallback)
    // - "none" / unset → no icon
    const objData = bloobObjectsRegistry[bloobObject];
    if (bloobObject && objData && pageInfo && perPageLinks[pageInfo.url]) {
      const hasSpecificImage = parseObjectImageField(objData.image);
      const isDefault = objData.image === "default";
      if (hasSpecificImage) {
        perPageLinks[pageInfo.url].bloobIcon = `/assets/objects/bloob-icons/${bloobObject}-icon.png`;
      } else if (isDefault) {
        perPageLinks[pageInfo.url].bloobIcon = "/favicon.png";
      }
    }

    // Propagate extra frontmatter fields to the graph node.
    // Sites configure which fields to include per bloob-object type in
    // sites/[site].yaml under graph.extra_fields.[type]: [field, ...].
    // The special key "tags" maps to the already-extracted pageTags array.
    if (bloobObject && pageInfo && perPageLinks[pageInfo.url]) {
      const extraFieldList = siteConfig?.graph?.extra_fields?.[bloobObject] || [];
      for (const field of extraFieldList) {
        if (field === "tags") {
          if (pageTags.length > 0) perPageLinks[pageInfo.url].tags = pageTags;
        } else if (frontmatter[field] !== undefined && frontmatter[field] !== null) {
          perPageLinks[pageInfo.url][field] = frontmatter[field];
        }
      }
    }

    // Collect page data for tag index
    if (pageTags.length > 0 && pageInfo) {
      allPageData.push({
        title: pageTitle,
        url: pageInfo.url,
        tags: pageTags,
        excerpt: frontmatter.description || "",
      });
    }

    // Add date if we got it from git and it's not already set
    if (gitDate && !frontmatter.date) {
      outputFrontmatter.date = gitDate;
      stats.gitDatesFound++;
    } else if (!gitDate && !frontmatter.date) {
      stats.gitDatesMissing++;
    }

    // Extract first image for OG preview
    const firstImage = extractFirstImage(processedContent);
    if (firstImage) {
      const imgFilename = path.basename(safeDecode(firstImage));
      const imgExt = path.extname(imgFilename).toLowerCase();
      const imgBase = imgFilename.replace(/\.[^.]+$/, "");
      // GIFs → first frame extracted as JPEG by generate-og-images.js
      const ogExt = imgExt === ".png" ? "png" : "jpeg";
      // encodeURIComponent the filename so URLs are valid (spaces → %20, @ → %40, etc.)
      // The OG generator writes files with the same encoding so names match on disk.
      outputFrontmatter.image = `/og/${encodeURIComponent(imgBase)}-og.${ogExt}`;
      // Taken from the body, so it is inside data: a locked or sealed note may not show it outside.
      outputFrontmatter.image_source = "body";
      // Also store image on the graph node for hover previews
      if (pageInfo && perPageLinks[pageInfo.url]) {
        perPageLinks[pageInfo.url].image = outputFrontmatter.image;
      }
    }

    // Add layout for Eleventy.
    // Priority order (highest → lowest):
    //   1. Explicit `layout: layouts/…` in the file's own frontmatter
    //   2. Layout declared on the bloob-type in _bloob-types.md / _bloob-objects.md
    //   3a. bloob-shape as layout shape (no renderFilescope) → layouts/[name].njk
    //   3b. defaultLayout from the shape's manifest.json (renderFilescope shapes)
    //   4. Default: layouts/page.njk (layouts/base.njk for index.md files)
    const hasEleventyLayout =
      frontmatter.layout && String(frontmatter.layout).startsWith("layouts/");

    // Resolve a layout from the bloob-object registry (optional `layout` column).
    // Value in the table should be just the filename, e.g. "project.njk" — we
    // prepend "layouts/" automatically. Empty / absent → no injection.
    const objLayout = objData?.layout?.trim();
    const bloobObjectLayout =
      objLayout ? `layouts/${objLayout.replace(/^layouts\//, "")}` : null;

    // Read defaultLayout from the shape's manifest.json when a shape is active.
    // Fills the gap for renderFilescope shapes (bloobShapeLayout is only set for
    // layout-only shapes without renderFilescope). Uses effectiveShape so the
    // default_shape setting also gets its manifest layout picked up.
    let shapeManifestLayout = null;
    if (effectiveShape && !bloobShapeLayout && BUILD_TARGET === "eleventy") {
      const manifestPath = path.join(ROOT_DIR, "lib/visualizers", effectiveShape, "manifest.json");
      if (await fs.pathExists(manifestPath)) {
        try {
          const manifest = JSON.parse(await fs.readFile(manifestPath, "utf-8"));
          shapeManifestLayout = manifest.defaultLayout || null;
        } catch (e) { /* ignore malformed manifest */ }
      }
    }

    if (BUILD_TARGET === "eleventy") {
      if (!hasEleventyLayout) {
        outputFrontmatter.layout = bloobObjectLayout ?? bloobShapeLayout ?? shapeManifestLayout ?? "layouts/page.njk";
      }
    }

    // Auto-inject Eleventy frontmatter for index.md / _index.md files.
    // Users should write plain content — no YAML boilerplate needed.
    // Works for root index.md (permalink: /) and subfolder index.md/_index.md (permalink: /folder/).
    const isIndexFile =
      ["index", "_index"].includes(path.basename(file.relativePath, ".md"));
    if (isIndexFile && BUILD_TARGET === "eleventy") {
      const dir = path.dirname(file.relativePath);
      // The file index is the single source of truth for URLs, so prefer the URL
      // it already computed for this page. The slugifyPath fallback covers pages
      // missing from the index (e.g. drafts) and derives the same value anyway.
      //
      // This used to be `"/" + dir + "/"` — the raw directory name, bypassing the
      // slug strategy. On a `case: lower` site that pinned the folder index at
      // "/Resources/" while its children lived under "/resources/", which macOS's
      // case-insensitive filesystem silently merged and Linux CI would not.
      const permalink = pageInfo?.url
        ?? (dir === "." ? "/" : "/" + slugifyPath(dir, slugStrategy) + "/");
      outputFrontmatter.permalink = permalink;
      if (!hasEleventyLayout) {
        outputFrontmatter.layout = bloobObjectLayout ?? bloobShapeLayout ?? shapeManifestLayout ?? "layouts/base.njk";
      }
      // Auto-inject folder slug and display title from directory name when not set by user.
      if (dir !== ".") {
        const folderSlug = path.basename(dir).replace(/\\/g, "/");
        if (!frontmatter.folder) {
          outputFrontmatter.folder = folderSlug;
        }
        // Only inject title when no real title exists — pageTitle falls back to
        // the filename stem ("index") when neither frontmatter title nor an H1
        // heading provides one. If a user wrote "# My Title", pageTitle is already
        // "My Title" (set via file-index-builder) and we must not overwrite it.
        const filenameStem = path.basename(file.relativePath, ".md");
        if (pageTitle === filenameStem) {
          const folderDisplay = smartTitleCase(folderSlug);
          outputFrontmatter.title = folderDisplay;
          outputFrontmatter.folder_display = folderDisplay;
        }
      }
      // Exclude from tag and section listings but keep in collections.all
      // so embed-pages.njk can generate /folder/embed/ URLs for them.
      outputFrontmatter.eleventyExcludeFromCollections = ["tagList"];
      outputFrontmatter.templateEngineOverride = "njk,md";
      outputFrontmatter.is_folder = true;
    }

    // Strip leading H1 from content body if it duplicates the page title.
    // page.njk renders <h1>{{ title_md or title }}</h1> — if markdown also
    // starts with "# Same Title" that heading would double-render.
    // If an H2 follows the H1, it is extracted as a subtitle (raw markdown preserved).
    const { content: deduped, subtitle, titleMd, heroImages } = stripLeadingTitleHeading(processedContent, pageTitle);
    if (deduped !== processedContent) {
      processedContent = deduped;
      console.log(`[process]   Stripped leading H1 matching title: "${pageTitle}"`);

      // title_md: raw markdown for template H1 rendering.
      // Prefer the value from file-index (handles explicit frontmatter titles with markdown).
      const rawTitleMd = pageInfo?.title_md || titleMd || null;
      if (rawTitleMd) {
        outputFrontmatter.title_md = rawTitleMd;
        console.log(`[process]   Preserved title_md: "${rawTitleMd}"`);
      }

      if (subtitle) {
        outputFrontmatter.subtitle = subtitle;
        console.log(`[process]   Extracted subtitle: "${subtitle}"`);
        // Add plain subtitle to graph data
        if (pageInfo && perPageLinks[pageInfo.url]) {
          perPageLinks[pageInfo.url].subtitle = stripInlineMarkdown(subtitle).trim();
        }
      }
      if (heroImages && heroImages.length > 0) {
        outputFrontmatter.hero_images = heroImages;
        console.log(`[process]   Extracted hero images: ${heroImages.join(', ')}`);
      }
    }

    // Head-only meta description (partials/seo-meta.njk): the author's description, else
    // subtitle + first prose, else the site description. Never written into `description`.
    outputFrontmatter.seo_description = buildSeoDescription({
      description: frontmatter.description,
      subtitle: outputFrontmatter.subtitle,
      body: processedContent,
      siteDescription: siteConfig.site?.description,
    });

    // Also handle title_md for pages where frontmatter.title contains markdown
    // but no H1 was stripped (e.g. user wrote title: _Italic_ in frontmatter directly).
    if (!outputFrontmatter.title_md && pageInfo?.title_md) {
      outputFrontmatter.title_md = pageInfo.title_md;
    }

    // Date prefix on the filename (YYYY-MM-DD- or "YYYY-MM-DD ").
    const { date: filenameDate } = stripDatePrefix(path.basename(file.relativePath, ".md"));

    //   The filename date supplies date_created when frontmatter omits one —
    //   universal Bloob Haus behavior (frontmatter always wins).
    if (filenameDate && outputFrontmatter.date_created == null) {
      outputFrontmatter.date_created = filenameDate;
    }

    //   URL control: Eleventy NATIVELY strips a leading YYYY-MM-DD- from the
    //   fileSlug/filePathStem (it treats the date as the page date), so left alone
    //   the date is dropped from the URL no matter what. We pin an explicit
    //   permalink to the index's computed URL (which honors url.date_prefix:
    //   keep/strip), so the setting really decides and the served URL is the
    //   same one internal links resolve to (pageInfo.url). In strip mode this is
    //   the URL Eleventy would have produced anyway.
    if (filenameDate
        && pageInfo?.url && outputFrontmatter.permalink == null) {
      outputFrontmatter.permalink = pageInfo.url;
    }

    // Normalize calendar-date fields to plain YYYY-MM-DD strings.
    // Bare YAML dates parse into UTC-midnight Date objects; if left as Dates they
    // re-serialize to full ISO timestamps and format off-by-one in negative-offset
    // timezones. Quoted YYYY-MM-DD strings round-trip cleanly and feed the
    // dateFormat filter's string path. Universal: applies to every theme.
    if (outputFrontmatter.date_created != null) {
      outputFrontmatter.date_created = toDateOnly(outputFrontmatter.date_created);
    }
    if (Array.isArray(outputFrontmatter.date_updated)) {
      outputFrontmatter.date_updated = outputFrontmatter.date_updated.map(toDateOnly);
    } else if (outputFrontmatter.date_updated != null) {
      outputFrontmatter.date_updated = toDateOnly(outputFrontmatter.date_updated);
    }

    // Card text for collection post cards. Same visibility rule as graph.json:
    // unlisted pages are never listed, so they get no card text either.
    if (pageInfo && !isUnlisted) {
      const authored = frontmatter.excerpt || frontmatter.description;
      const excerpt = authored ? String(authored).trim() : extractExcerpt(processedContent);
      const dateMatch = /\d{4}-\d{2}-\d{2}/.exec(String(outputFrontmatter.date_created ?? ""));
      const cardTags = pageTags.filter(
        (t) => !["all", "nav", "posts", "not-for-public"].includes(String(t).toLowerCase()),
      );
      pagePreviews[pageInfo.url] = {
        ...(excerpt && { excerpt }),
        ...(dateMatch && { date: dateMatch[0] }),
        ...(cardTags.length && { tags: cardTags }),
      };
      // Themes that draw objects get each page's kind and outside details in the catalog, so
      // rooms can draw closed objects. Other themes' catalogs stay exactly as they were.
      if (themeHasObjects && perPageLinks[pageInfo.url]) {
        const fields = catalogFields({
          effectiveShape,
          frontmatter,
          url: pageInfo.url,
          fileName: path.basename(file.relativePath, ".md"),
          excerpt,
        });
        Object.assign(perPageLinks[pageInfo.url], fields);
      }
    }

    // Pictures a template shape names in its manifest ("images": ["front", "back"]) resolve to
    // site addresses, like pictures in the body (next to the note first, then by name).
    const shapeImages = bloobShapeLayout && templateShapes.get(effectiveShape)?.manifest?.images;
    if (Array.isArray(shapeImages)) {
      for (const key of shapeImages) {
        if (!frontmatter[key]) continue;
        const url = resolveAttachmentPath(String(frontmatter[key]), attachmentIndex, { sourceVaultPath: file.relativePath });
        if (url) outputFrontmatter[key] = url;
        else console.warn(`[shape] ${file.relativePath}: ${key}: "${frontmatter[key]}" was not found`);
      }
    }

    // A marble drawn by the engine shows its baked picture and its color when closed, listed or
    // not (an unlisted page is exactly the one shared by link); the bake reads this list.
    if (themeHasObjects && pageInfo && bloobShapeLayout && effectiveShape === "marble") {
      const outside = catalogFields({ effectiveShape, frontmatter, url: pageInfo.url, fileName: path.basename(file.relativePath, ".md") });
      outputFrontmatter.closed_picture = outside.closedPicture;
      outputFrontmatter.color = outside.color;
      marblePictures.push({ id: pageInfo.url, image: outputFrontmatter.image, color: outside.color });
    }

    // An object that shares offers its note as markdown: written beside the page as source.md
    // (src/_share/ is copied to the site as is, never read as a page).
    if (themeHasObjects && pageInfo && bloobShapeLayout && templateShapes.get(effectiveShape)?.manifest?.shares) {
      const sharePath = path.join(outputDir, "_share", pageInfo.url, "source.md");
      await fs.outputFile(sharePath, cleanMarkdownForSharing(rawContent, {
        publishedSlugs,
        dates: { created: outputFrontmatter.date_created, updated: outputFrontmatter.date_updated },
        siteUrl: siteConfig.site?.url,
        resolveImage: (ref) => resolveAttachmentPath(ref, attachmentIndex, { sourceVaultPath: file.relativePath }),
      }));
    }

    // Reconstruct the file with frontmatter
    const outputContent = matter.stringify(processedContent, outputFrontmatter);

    // Determine output path (preserve folder structure, sanitize spaces → hyphens)
    const sanitizedRelPath = file.relativePath.split(path.sep).map(seg => seg.replace(/ /g, '-')).join(path.sep);
    const outputPath = path.join(outputDir, sanitizedRelPath);
    await fs.ensureDir(path.dirname(outputPath));
    await fs.writeFile(outputPath, outputContent);

    stats.filesProcessed++;
    console.log(
      `[process]   → Written to: ${path.relative(ROOT_DIR, outputPath)}`,
    );
  }

  // Step 7: Build tag index first (needed by graph builder for tag nodes)
  console.log("\n--- Step 7: Building tag index ---");
  const tagIndex = buildTagIndex(allPageData);
  const tagIndexDir = path.join(outputDir, "_data");
  await fs.ensureDir(tagIndexDir);
  const tagIndexPath = path.join(tagIndexDir, "tagIndex.json");
  await fs.writeJson(tagIndexPath, tagIndex, { spaces: 2 });
  console.log(
    `[tags] Wrote ${Object.keys(tagIndex).length} tags to tagIndex.json (${stats.tagsExtracted} total tag references)`,
  );

  // Persist the attachment index (basename/vault-path → resolved URL) as build data.
  // Shapes that carry their own image refs (e.g. scene-nav, whose markdown-link images
  // the general resolver skips) read this at render to resolve refs themselves. Written
  // to _data so it is build data, not a served file.
  const attachmentIndexPath = path.join(tagIndexDir, "attachmentIndex.json");
  await fs.writeJson(
    attachmentIndexPath,
    { byBasename: attachmentIndex.byBasename || {}, byVaultPath: attachmentIndex.byVaultPath || {} },
    { spaces: 0 },
  );
  console.log(
    `[attachments] Wrote attachmentIndex.json (${Object.keys(attachmentIndex.byBasename || {}).length} basenames)`,
  );

  if (themeHasObjects) await fs.outputJson(path.join(tagIndexDir, "marblePictures.json"), marblePictures);

  // Card text for collection post cards (see pagePreviews above).
  const pagePreviewsPath = path.join(tagIndexDir, "pagePreviews.json");
  await fs.writeJson(pagePreviewsPath, pagePreviews, { spaces: 0 });
  console.log(`[previews] Wrote pagePreviews.json (${Object.keys(pagePreviews).length} pages)`);

  // Step 8: Build and write graph.json + run visualizer preprocess hooks
  console.log("\n--- Step 8: Building graph data + visualizer hooks ---");
  const graphData = buildGraph(perPageLinks, tagIndex);
  const graphPath = path.join(outputDir, "graph.json");
  await fs.writeJson(graphPath, graphData, { spaces: 2 });
  console.log(
    `[graph] Wrote ${graphData.nodes.length} nodes, ${graphData.links.length} links to graph.json`,
  );

  // Auto-discover preprocess-hook.js in each visualizer folder and call it.
  // Visualizers export preprocessHook({ contentDir, outputDir }) to generate
  // any additional files they need — no manual wiring required.
  const hookFiles = await glob("lib/visualizers/*/preprocess-hook.js", {
    cwd: ROOT_DIR,
  });
  for (const hookFile of hookFiles) {
    try {
      const mod = await import(pathToFileURL(path.join(ROOT_DIR, hookFile)).href);
      if (typeof mod.preprocessHook === "function") {
        console.log(`[preprocess] Running hook: ${hookFile}`);
        await mod.preprocessHook({ contentDir, outputDir });
      }
    } catch (e) {
      console.warn(`[preprocess] Hook failed (${hookFile}): ${e.message}`);
    }
  }

  // Step 8.5: Write bloobObjects.json
  // Resolve raw image fields to root-relative URL paths for direct use in templates.
  // The `imageUrl` field is what templates should use for <img src>; `image` keeps the raw value.
  console.log("\n--- Step 8.5: Writing bloobObjects.json ---");
  const bloobObjectsPath = path.join(outputDir, "_data", "bloobObjects.json");
  const resolvedRegistry = {};
  for (const [type, data] of Object.entries(bloobObjectsRegistry)) {
    let imageUrl = null;
    if (data.image === "default") {
      imageUrl = null; // banner.njk falls back to /assets/objects/[type].png (marble.png)
    } else {
      const relPath = parseObjectImageField(data.image);
      if (relPath) {
        // Convert decoded filesystem path to root-relative URL (encode each segment)
        imageUrl = "/" + relPath.split("/").map((p) => encodeURIComponent(p)).join("/");
      }
    }
    resolvedRegistry[type] = { ...data, imageUrl };
  }
  await fs.writeJson(bloobObjectsPath, resolvedRegistry, { spaces: 2 });
  console.log(
    `[bloob-objects] Wrote ${Object.keys(resolvedRegistry).length} object types to bloobObjects.json`,
  );

  // Step 9: Copy attachments (vault structure preserved — files land at vault-relative paths)
  console.log("\n--- Step 9: Copying attachments ---");
  // features.referenced_attachments_only: copy an attachment only when something being
  // published names it — otherwise every image, PDF and video in the vault reaches the site,
  // including ones only private notes use. Off by default (unchanged behavior).
  let select = null;
  if (siteConfig.features?.referenced_attachments_only) {
    const publishedText = await glob("**/*.{md,json}", {
      cwd: outputDir,
      absolute: true,
      ignore: [
        "_data/attachmentIndex.json", // names every attachment in the vault
        "assets/**",
        "_includes/**",
        "media/optimized/**",
      ],
    });
    const vaultSettings = await glob("_bloob-*.md", { cwd: contentDir, absolute: true });
    const parts = [JSON.stringify(siteConfig)];
    for (const f of [...publishedText, ...vaultSettings]) parts.push(await fs.readFile(f, "utf-8"));
    const corpus = parts.join("\n");
    select = (files) =>
      selectReferencedAttachments(files, corpus, {
        readText: (f) => fs.readFileSync(path.join(contentDir, f), "utf-8"),
      });
  }
  const { copied } = await copyAttachments(
    contentDir,
    obsidianConfig.attachmentFolderPath,
    staticDir,
    { select },
  );
  stats.attachmentsCopied = copied.length;

  // Step 9.5: Auto-generate folder index stubs
  // For each top-level content subdirectory that has pages but no user-provided index.md,
  // write a stub that renders the folder-index layout (lists all pages in that collection).
  // If the user's vault has an index.md in a folder, that file was already written in Step 6
  // and takes priority — we skip stub generation for that folder.
  console.log("\n--- Step 9.5: Generating folder index stubs ---");
  const SKIP_DIRS = new Set(["media", "assets", "tags", "pagefind", "og", "search"]);

  // Resolved once: theme override wins over _base. Read up-front so a missing
  // template is reported once rather than per folder.
  const folderIndexTemplatePath = resolveFolderIndexTemplate(
    path.join(ROOT_DIR, "themes"),
    siteConfig.theme,
  );
  const folderIndexTemplate = folderIndexTemplatePath
    ? await fs.readFile(folderIndexTemplatePath, "utf-8")
    : null;
  if (folderIndexTemplatePath) {
    console.log(
      `[folder-index] Template: ${path.relative(ROOT_DIR, folderIndexTemplatePath)}`,
    );
  }
  try {
    const entries = await fs.readdir(outputDir, { withFileTypes: true });

    // Build a set of slugs claimed by root-level .md files (e.g. "Notes.md" → "notes").
    // If a root file's slug matches a folder name, that file likely owns the permalink — skip stub.
    const rootFileSlugs = new Set(
      entries
        .filter((e) => !e.isDirectory() && e.name.endsWith(".md"))
        .map((e) => e.name.slice(0, -3).toLowerCase().replace(/\s+/g, "-"))
    );

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (entry.name.startsWith("_") || entry.name.startsWith(".")) continue;
      if (SKIP_DIRS.has(entry.name)) continue;

      const folderSlug = entry.name;
      const indexPath = path.join(outputDir, folderSlug, "index.md");
      const _indexPath = path.join(outputDir, folderSlug, "_index.md");

      // Skip if an index file already exists — either user-provided index.md/_index.md (Step 6)
      // or a theme-provided index.njk assembled into src by assemble-src.js.
      // Both claim the same permalink so generating a stub would cause a conflict.
      if (await fs.pathExists(indexPath) || await fs.pathExists(_indexPath)) continue;
      const folderContents = await fs.readdir(path.join(outputDir, folderSlug));
      if (folderContents.some((f) => (f.startsWith("index.") || f.startsWith("_index.")) && f !== "index.md" && f !== "_index.md")) continue;

      // An unlisted_folders folder gets no index page at all: /clients/ answers 404 instead of
      // announcing that the folder exists (security-by-obscurity.md, step 4).
      if (isInUnlistedFolder(`${folderSlug}/`, unlistedFolders)) {
        console.log(`[folder-index] Skipping stub for /${folderSlug}/ — unlisted_folders`);
        continue;
      }

      // Skip if a root-level file claims the same permalink slug (e.g. Notes.md → /notes/)
      if (rootFileSlugs.has(folderSlug.toLowerCase())) {
        console.log(`[folder-index] Skipping stub for /${folderSlug}/ — root file claims this slug`);
        continue;
      }

      // Display name comes from the ORIGINAL folder name, never the slug, so
      // acronyms survive on `case: lower` sites ("come-to-MELT" → "Come to MELT").
      const folderDisplay = folderDisplayName(folderSlug);

      // `folderSlug` is the on-disk directory name and stays that way for
      // filesystem paths — but EVERY value the template interpolates is either a
      // URL or a graph lookup key, so `slug` must go through the site's slug
      // strategy first. This is exactly the trap folder-index-template.js's
      // header warns about, from both ends:
      //   - `source: folder=Resources` matches nothing, silently, because
      //     graph.json's `section` is slugified
      //   - `permalink: /Resources/` puts a folder index at a different path
      //     from its own children on a case-sensitive filesystem
      const folderUrlPath = slugifyPath(folderSlug, slugStrategy);

      // The stub body comes from a markdown TEMPLATE that composes a shape —
      // themes/<theme>/templates/folder-index.md, else themes/_base/. It used
      // to be a hard-coded HTML string containing folder-preview's container
      // div, which opted folder indexes out of the shape system and duplicated
      // markup owned by a stylesheet elsewhere.
      //
      // Placeholders are substituted here, at generation time, so the slug is
      // baked in before Eleventy sees the file. Stubs bypass Step 6, so the
      // template carries every frontmatter key Step 6 would have injected.
      if (!folderIndexTemplate) {
        console.warn(
          `[folder-index] No folder-index template found — skipping stub for /${folderSlug}/`,
        );
        continue;
      }

      const stub = renderFolderIndexTemplate(folderIndexTemplate, {
        slug: folderUrlPath,
        folder_display: folderDisplay,
      });

      await fs.writeFile(indexPath, stub, "utf-8");
      console.log(`[folder-index] Generated stub for /${folderSlug}/`);
    }
  } catch (e) {
    console.warn(`[folder-index] Stub generation failed: ${e.message}`);
  }

  // Validation report: broken links
  if (brokenLinkDetails.length > 0) {
    console.log("\n========================================");
    console.log("  VALIDATION REPORT: BROKEN LINKS");
    console.log("========================================");
    for (const item of brokenLinkDetails) {
      console.log(`  [${item.type}] ${item.source} → ${item.target}`);
    }
    console.log(`\n  Total: ${brokenLinkDetails.length} broken link(s)`);
    console.log("========================================\n");
  }

  // Write validation report JSON for CI consumption
  const validationReport = {
    timestamp: new Date().toISOString(),
    brokenLinks: brokenLinkDetails,
    stats: {
      totalBroken: brokenLinkDetails.length,
      totalResolved: stats.linksResolved,
    },
  };
  const reportPath = path.join(outputDir, "_data", "validation-report.json");
  await fs.writeJson(reportPath, validationReport, { spaces: 2 });

  // Summary
  console.log("\n========================================");
  console.log("  PREPROCESSING COMPLETE");
  console.log("========================================");
  console.log(`  Files processed: ${stats.filesProcessed}`);
  console.log(`  Files excluded:  ${stats.filesExcluded}`);
  console.log(`  Links resolved:  ${stats.linksResolved}`);
  console.log(`  Links broken:    ${stats.linksBroken}`);
  console.log(`  Transclusions:   ${stats.transclusions}`);
  console.log(`  Tags extracted:  ${stats.tagsExtracted}`);
  console.log(`  Unique tags:     ${Object.keys(tagIndex).length}`);
  console.log(`  Attachments:     ${stats.attachmentsCopied}`);
  console.log(`  Git dates found: ${stats.gitDatesFound}`);
  console.log(`  Git dates missing: ${stats.gitDatesMissing}`);
  if (stats.gitDatesMissing > 0) {
    console.log(
      `  ⚠ ${stats.gitDatesMissing} files have no git date — recipe ordering may be wrong.`,
    );
    console.log(
      `    Make sure content repo is cloned with full history (not --depth 1).`,
    );
  }
  console.log("========================================\n");

  // Date redirects (url.date_redirect, on by default): the other form of every
  // date-prefixed URL → the real one. Written to _redirects after Eleventy builds
  // (build-site.js / dev-local.js --build), since Eleventy owns the output folder.
  const dateRedirects = dateRedirectsOn
    ? buildDateRedirects(fileIndex.pages, { published: new Set(published.map((f) => f.relativePath)) })
    : [];
  if (dateRedirects.length) {
    console.log(`[date-redirects] ${dateRedirects.length} date-prefixed URL redirect(s) queued for _redirects`);
  }

  return { ...stats, brokenLinkDetails, dateRedirects };
}

// Run directly if this is the main module
if (isMainModule(import.meta.url)) {
  // Load environment variables from .env.local
  const envPath = path.join(ROOT_DIR, ".env.local");
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, "utf-8");
    for (const line of envContent.split("\n")) {
      const [key, ...valueParts] = line.split("=");
      if (key && valueParts.length > 0) {
        process.env[key.trim()] = valueParts.join("=").trim();
      }
    }
  }

  // Optional --content-dir flag for local dev (skips GitHub clone)
  const contentDirArg = process.argv
    .find((a) => a.startsWith("--content-dir="))
    ?.replace("--content-dir=", "");
  const contentDir = contentDirArg ? path.resolve(contentDirArg) : undefined;

  preprocessContent({ ...(contentDir && { contentDir }) })
    .then((stats) => {
      console.log("Preprocessing completed successfully!");
    })
    .catch((error) => {
      console.error("Preprocessing failed:", error.message);
      process.exit(1);
    });
}
