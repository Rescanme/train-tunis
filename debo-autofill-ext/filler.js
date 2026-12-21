/**
 * Universal 1-click DEBO form autofiller.
 * Injected via chrome.scripting.executeScript into active tab (allFrames: true).
 * NEVER submits any form (R-001). NEVER checks legal/terms/payment checkboxes.
 */
window.__deboRunAutofill = function (payload) {
  const { artist, contact, options = {} } = payload || {};
  const overwrite = Boolean(options.overwrite);
  const filled = [];
  const fileUploads = [];
  const skipped = [];

  if (!artist || !contact) {
    return { filled, fileUploads, skipped, error: "Missing artist/contact payload" };
  }

  const norm = (s) =>
    String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();

  const isVisible = (el) => {
    if (!el) return false;
    if (el.disabled || el.readOnly) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 2 && rect.height > 2;
  };

  const getLabelText = (el) => {
    const parts = [];
    // Google Forms question heading
    const gfItem = el.closest('[role="listitem"]');
    if (gfItem) {
      const heading = gfItem.querySelector('[role="heading"], .M7eMe');
      if (heading) parts.push(heading.innerText || heading.textContent);
    }
    // <label for="id">
    if (el.id) {
      try {
        const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (lbl) parts.push(lbl.innerText || lbl.textContent);
      } catch {}
    }
    // Wrapping <label>
    const wrapLabel = el.closest("label");
    if (wrapLabel) parts.push(wrapLabel.innerText || wrapLabel.textContent);
    // aria-labelledby
    const lblBy = el.getAttribute("aria-labelledby");
    if (lblBy) {
      lblBy.split(/\s+/).forEach((id) => {
        const node = document.getElementById(id);
        if (node) parts.push(node.innerText || node.textContent);
      });
    }
    // Direct attributes
    [
      el.getAttribute("aria-label"),
      el.getAttribute("placeholder"),
      el.getAttribute("title"),
      el.getAttribute("name"),
      el.id,
    ].forEach((v) => v && parts.push(v));

    // Formstack / WPForms / Gravity / JotForm / generic wrapper label
    const wrapper = el.closest(
      ".fsCell, .fsRowBody, .gfield, .wpforms-field, .form-line, .form-group, .field, .elementor-field-group, .hs-form-field, fieldset, .mb-3, .form-item, .question"
    );
    if (wrapper) {
      const lbl = wrapper.querySelector(
        "label, legend, .fsLabel, .gfield_label, .wpforms-field-label, .form-label, .control-label, .field-label"
      );
      if (lbl && (lbl.innerText || lbl.textContent)) {
        parts.push(lbl.innerText || lbl.textContent);
      }
    }

    // Table row fallback (<td>Label</td><td><input></td>)
    const td = el.closest("td");
    if (td && td.previousElementSibling) {
      parts.push(td.previousElementSibling.innerText || "");
    }

    return norm(parts.filter(Boolean).join(" "));
  };

  const truncate = (value, maxLen) => {
    const str = String(value || "");
    if (!maxLen || maxLen <= 0 || str.length <= maxLen) return str;
    const cut = str.slice(0, maxLen);
    const lastSpace = cut.lastIndexOf(" ");
    return (lastSpace > maxLen * 0.6 ? cut.slice(0, lastSpace) : cut).trim();
  };

  const setNativeValue = (el, val) => {
    const maxLen = parseInt(el.getAttribute("maxlength"), 10);
    const finalVal = truncate(val, Number.isFinite(maxLen) ? maxLen : 0);
    const proto =
      el.tagName === "TEXTAREA"
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
    el.focus();
    if (descriptor && descriptor.set) {
      descriptor.set.call(el, finalVal);
    } else {
      el.value = finalVal;
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));
    return finalVal;
  };

  const markFilled = (el) => {
    el.style.outline = "2px solid #10b981";
    el.style.outlineOffset = "1px";
    el.style.backgroundColor = "rgba(16, 185, 129, 0.08)";
  };

  const firstVideo = artist.video_1 || "";
  const secondVideo = artist.video_2 || artist.video_1 || "";
  const mainWebsite = artist.website_url || artist.epk_url || contact.website || "";
  const mainMusic =
    artist.spotify_url ||
    artist.bandcamp_url ||
    artist.deezer_url ||
    artist.mp3_folder_url ||
    artist.video_1 ||
    artist.epk_url ||
    "";
  const epkLink = artist.epk_url || artist.website_url || "";
  const countryPrimary = (artist.country || "Tunisia").split("/")[0].trim();
  const cityPrimary = (artist.city || "Tunis").split("/")[0].trim();

  // Safety: never auto-fill consent, privacy, fee/payment confirmations, passwords, or captchas
  const isBlockedLabel = (lbl) =>
    /(password|mot de passe|captcha|recaptcha|turnstile|credit card|card number|cvv|iban|bic|routing|ssn|passport|visa number|fee paid|payment|terms|conditions|privacy|rgpd|gdpr|agree|consent|signature|date of birth|birthday|pronoun)/.test(
      lbl
    );

  // Ordered matching rules (specific before generic!)
  const resolveValue = (lbl, tag, inputType) => {
    if (!lbl || isBlockedLabel(lbl)) return null;

    // Email
    if (inputType === "email" || /\b(e ?mail|courriel|adresse mail)\b/.test(lbl)) {
      return { key: "email", value: contact.email };
    }

    // Phone / WhatsApp
    if (
      inputType === "tel" ||
      /\b(phone|telephone|tel|mobile|whatsapp|cell|numero)\b/.test(lbl)
    ) {
      return { key: "phone", value: contact.phone };
    }

    // Social / Media URLs (specific first!)
    if (/\b(instagram|insta|\big\b)\b/.test(lbl)) {
      return artist.instagram_url ? { key: "instagram", value: artist.instagram_url } : null;
    }
    if (/\b(facebook|\bfb\b)\b/.test(lbl)) {
      return artist.facebook_url ? { key: "facebook", value: artist.facebook_url } : null;
    }
    if (/\b(bandcamp)\b/.test(lbl)) {
      return artist.bandcamp_url ? { key: "bandcamp", value: artist.bandcamp_url } : null;
    }
    if (/\b(deezer)\b/.test(lbl)) {
      return artist.deezer_url ? { key: "deezer", value: artist.deezer_url } : { key: "spotify", value: mainMusic };
    }
    if (/\b(apple music|itunes)\b/.test(lbl)) {
      return artist.apple_music_url ? { key: "apple_music", value: artist.apple_music_url } : { key: "spotify", value: mainMusic };
    }
    if (/\b(spotify|streaming)\b/.test(lbl)) {
      return { key: "spotify", value: mainMusic };
    }
    if (/\b(press link|article|review|media coverage)\b/.test(lbl)) {
      return artist.press_url ? { key: "press", value: artist.press_url } : null;
    }
    if (/\b(mp3|audio download|audio folder)\b/.test(lbl)) {
      const mp3Val = artist.mp3_folder_url || mainMusic;
      return mp3Val ? { key: "audio", value: mp3Val } : null;
    }
    if (/\b(soundcloud|audio|music link|listen|track|song|sample)\b/.test(lbl)) {
      return { key: "audio", value: mainMusic };
    }
    if (/\b(video 2|second video|live video 2|link 2)\b/.test(lbl)) {
      return secondVideo ? { key: "video_2", value: secondVideo } : null;
    }
    if (/\b(youtube|vimeo|video|live footage|performance link|reel|clip)\b/.test(lbl)) {
      return firstVideo ? { key: "video_1", value: firstVideo } : null;
    }
    if (/\b(epk|press kit|electronic press|one sheet|dossier de presse|bio pdf|media kit)\b/.test(lbl)) {
      return epkLink ? { key: "epk", value: epkLink } : null;
    }
    if (/\b(photo|press photo|high res|image link)\b/.test(lbl)) {
      return artist.photo_url ? { key: "photo", value: artist.photo_url } : null;
    }
    if (/\b(social|socials|reseaux)\b/.test(lbl)) {
      const s = artist.instagram_url || artist.facebook_url || mainWebsite;
      return s ? { key: "social", value: s } : null;
    }
    if (
      inputType === "url" ||
      /\b(website|web site|site web|homepage|url|portfolio|link)\b/.test(lbl)
    ) {
      // Avoid putting website into video/music fields (already caught above)
      return mainWebsite ? { key: "website", value: mainWebsite } : null;
    }

    // Artist / Band / Project Name (MUST run before generic "name"!)
    if (
      /\b(artist|band|act|group|ensemble|project|performer|groupe|projet|nom artistique|stage name|musician name|company act)\b/.test(
        lbl
      ) &&
      /\b(name|nom|title|titre|project|band|act|artist|groupe)\b/.test(lbl)
    ) {
      return { key: "artist_name", value: artist.name };
    }
    if (/\b(band|act|artist|ensemble)\b/.test(lbl) && !/\b(email|bio|count|size|number|fee|city|country|origin|website|link|video|genre|style|description|photo|member|rider|tech)\b/.test(lbl)) {
      return { key: "artist_name", value: artist.name };
    }

    // Organization / Management / Booking Agency / Label
    if (/\b(organization|organisation|agency|agence|management|manager company|label|company|societe|structure|association)\b/.test(lbl)) {
      return { key: "organization", value: contact.organization };
    }

    // Role / Title / Position
    if (/\b(role|position|job title|fonction|titre du poste)\b/.test(lbl)) {
      return { key: "role", value: artist.role_title };
    }

    // Contact first / last / full name
    if (/\b(first name|firstname|given name|prenom)\b/.test(lbl)) {
      return { key: "first_name", value: contact.first_name };
    }
    if (/\b(last name|lastname|surname|family name|nom de famille)\b/.test(lbl)) {
      return { key: "last_name", value: contact.last_name };
    }
    if (/\b(contact name|your name|full name|representative|submitter|applicant|nom complet|votre nom|booking contact|nom)\b/.test(lbl)) {
      return { key: "contact_name", value: contact.full_name };
    }

    // City / Country / Location / Origin
    if (/\b(city|ville|town|base city|hometown)\b/.test(lbl)) {
      return { key: "city", value: cityPrimary };
    }
    if (/\b(country|pays|nationality|nation|territory|residence)\b/.test(lbl)) {
      return { key: "country", value: countryPrimary };
    }
    if (/\b(origin|based in|location|provenance|where are you from|from)\b/.test(lbl)) {
      return { key: "origin", value: artist.origin || `${cityPrimary}, ${countryPrimary}` };
    }

    // Lineup / Band Size / Musicians Count / Touring party
    if (/\b(touring|traveling|travelling|total people|party size|delegation)\b/.test(lbl)) {
      if (artist.touring_count) return { key: "touring_count", value: artist.touring_count };
    }
    if (/\b(how many|number of|band size|musicians|members|performers|effectif|nombre|on stage|players|pieces)\b/.test(lbl)) {
      const val = inputType === "number" ? artist.stage_count || artist.touring_count : artist.stage_count || artist.lineup;
      return val ? { key: "band_size", value: val } : null;
    }
    if (/\b(lineup|line up|instrumentation|instruments|formation|composition)\b/.test(lbl)) {
      return { key: "lineup", value: artist.lineup };
    }

    // Set duration / Length
    if (/\b(duration|set length|length|minutes|duree|temps de scene)\b/.test(lbl)) {
      return { key: "duration", value: artist.set_duration };
    }

    // Genre / Style / Category
    if (/\b(genre|style|music type|category|categorie|musical|discipline)\b/.test(lbl)) {
      return { key: "genre", value: artist.genre };
    }

    // Language
    if (/\b(language|langue|sung in)\b/.test(lbl)) {
      return { key: "language", value: artist.languages || "Arabic / Instrumental" };
    }

    // Technical / Backline / Rider
    if (/\b(tech|technical|rider|backline|stage plot|sound|fiche technique|besoins techniques|equipment)\b/.test(lbl)) {
      return { key: "tech", value: artist.tech };
    }

    // Fee / Guarantee / Honorarium (skip numeric inputs if fee isn't purely numeric)
    if (/\b(fee|cachet|guarantee|honorarium|compensation|budget)\b/.test(lbl)) {
      if (inputType === "number") return null;
      return { key: "fee", value: artist.fee };
    }

    // Short / Long Bio / Description / Comments / Message
    if (/\b(short bio|brief|summary|elevator|tagline|one liner|teaser|short description|bio courte)\b/.test(lbl)) {
      return { key: "bio_short", value: artist.bio_short };
    }
    if (
      tag === "TEXTAREA" &&
      /\b(bio|biography|about|description|press|story|presentation|tell us|notes|additional|comment|message|why|pitch|info|summary|other)\b/.test(
        lbl
      )
    ) {
      return { key: "bio_long", value: artist.bio_long };
    }
    if (/\b(bio|biography|presentation|artist description)\b/.test(lbl)) {
      return { key: "bio_short", value: artist.bio_short };
    }

    return null;
  };

  // Match <select> options cleanly
  const selectBestOption = (selectEl, rawVal, fieldKey) => {
    const target = norm(rawVal);
    if (!target) return null;
    const opts = Array.from(selectEl.options).filter((o) => o.value && !o.disabled);
    if (!opts.length) return null;

    const candidates = [target];
    if (fieldKey === "country") {
      if (target.includes("tunisia")) candidates.push("tunisie", "tn", "tun");
      if (target.includes("france")) candidates.push("fr", "fra");
    }
    if (fieldKey === "genre") {
      target.split(/\s+/).forEach((w) => {
        if (w.length >= 4) candidates.push(w);
      });
      candidates.push("world", "jazz", "hip hop", "reggae", "fusion", "international");
    }

    // 1. Exact text/value match
    for (const c of candidates) {
      const hit = opts.find((o) => norm(o.text) === c || norm(o.value) === c);
      if (hit) return hit;
    }
    // 2. Contains match
    for (const c of candidates) {
      if (c.length < 3) continue;
      const hit = opts.find((o) => norm(o.text).includes(c) || c.includes(norm(o.text)));
      if (hit) return hit;
    }
    return null;
  };

  // 1) Process standard inputs, textareas, selects
  const controls = document.querySelectorAll("input, textarea, select");
  let firstFilledEl = null;

  controls.forEach((el) => {
    const tag = el.tagName;
    const inputType = (el.getAttribute("type") || "text").toLowerCase();

    if (inputType === "file") {
      if (isVisible(el)) {
        fileUploads.push(getLabelText(el).slice(0, 60) || "File upload");
      }
      return;
    }

    if (
      ["hidden", "submit", "button", "reset", "image", "password", "radio", "checkbox"].includes(
        inputType
      )
    ) {
      return;
    }

    if (!isVisible(el)) return;

    const lbl = getLabelText(el);
    const match = resolveValue(lbl, tag, inputType);
    if (!match || !match.value) return;

    if (tag === "SELECT") {
      if (!overwrite && el.selectedIndex > 0 && el.value) {
        skipped.push(match.key);
        return;
      }
      const opt = selectBestOption(el, match.value, match.key);
      if (!opt) return;
      el.value = opt.value;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      markFilled(el);
      filled.push({ field: match.key, label: opt.text });
      if (!firstFilledEl) firstFilledEl = el;
      return;
    }

    // Text / Email / Tel / URL / Number / Textarea
    if (!overwrite && String(el.value || "").trim().length > 0) {
      skipped.push(match.key);
      return;
    }

    const used = setNativeValue(el, match.value);
    markFilled(el);
    filled.push({
      field: match.key,
      label: used.length > 42 ? used.slice(0, 40) + "…" : used,
    });
    if (!firstFilledEl) firstFilledEl = el;
  });

  // 2) Safe Google Forms / ARIA checkbox & radio matching for Genre
  const genreTokens = norm(artist.genre)
    .split(/\s+/)
    .filter((w) => w.length >= 4);
  if (genreTokens.length) {
    document.querySelectorAll('[role="checkbox"], [role="radio"]').forEach((node) => {
      const gfItem = node.closest('[role="listitem"]');
      if (!gfItem) return;
      const heading = norm(
        (gfItem.querySelector('[role="heading"], .M7eMe') || {}).innerText || ""
      );
      if (!/(genre|style|category|categorie)/.test(heading)) return;
      if (isBlockedLabel(heading)) return;
      const optText = norm(node.getAttribute("data-value") || node.getAttribute("aria-label") || "");
      if (!optText) return;
      const hit = genreTokens.some((tok) => optText.includes(tok));
      if (hit && node.getAttribute("aria-checked") !== "true") {
        node.click();
        markFilled(node);
        filled.push({ field: "genre_choice", label: optText });
      }
    });
  }

  // 3) Check safe standard genre checkboxes ONLY when inside a genre fieldset/group
  document.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
    if (!isVisible(cb) || cb.checked) return;
    const lbl = getLabelText(cb);
    if (isBlockedLabel(lbl)) return;
    const group = cb.closest("fieldset, .fsCell, .gfield, .wpforms-field");
    const groupText = group
      ? norm((group.querySelector("legend, .fsLabel, .gfield_label, .wpforms-field-label") || {}).innerText || "")
      : "";
    if (!/(genre|style)/.test(groupText)) return;
    const hit = genreTokens.some((tok) => lbl.includes(tok));
    if (hit) {
      cb.click();
      markFilled(cb);
      filled.push({ field: "genre_cb", label: lbl.slice(0, 30) });
    }
  });

  if (firstFilledEl && window === window.top) {
    try {
      firstFilledEl.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch {}
  }

  return {
    filled,
    fileUploads,
    skipped,
    frameUrl: location.hostname,
  };
};
