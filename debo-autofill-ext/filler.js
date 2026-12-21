/**
 * Universal 1-click DEBO form autofiller v1.2.0.
 * Tuned directly against live 2027 festival forms scanned 2026-12-21:
 *   - Musikfest 2027 (Formstack)
 *   - Departure Festival 2027 (vFairs, 6 steps)
 *   - The Great Escape 2027 (EMS)
 *   - The Music Imbizo 2027 (Google Form)
 *   - Winnipeg International Jazz Festival 2027 (Fillout)
 *   - T.U. Jazz Fest 2027 (Google Form)
 * Injected via chrome.scripting.executeScript (allFrames: true).
 * NEVER submits any form (R-001). NEVER checks legal/terms/marketing/payment boxes.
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
      const heading = gfItem.querySelector(
        '[role="heading"], .M7eMe, .freebirdFormviewerComponentsQuestionBaseTitle'
      );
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

    // Formstack / vFairs / Fillout / WPForms / Gravity / JotForm wrapper label
    const wrapper = el.closest(
      ".fsCell, .fsRowBody, .fsSubFieldGroup, .gfield, .wpforms-field, .form-line, .form-group, .field, .elementor-field-group, .hs-form-field, fieldset, .mb-3, .form-item, .question, [data-field-id]"
    );
    if (wrapper) {
      const lbl = wrapper.querySelector(
        "label, legend, .fsLabel, .gfield_label, .wpforms-field-label, .form-label, .control-label, .field-label, h3, h4"
      );
      if (lbl && (lbl.innerText || lbl.textContent)) {
        parts.push(lbl.innerText || lbl.textContent);
      }
      // Formstack sub-label (First Name / Last Name inside composite Name field)
      const subParent = el.closest(".fsSubField");
      if (subParent) {
        const subLbl = subParent.querySelector("label, .fsSupporting");
        if (subLbl) parts.push(subLbl.innerText || subLbl.textContent);
      }
    }

    // Previous sibling label fallback (EMS / custom forms)
    if (!parts.length && el.parentElement?.previousElementSibling) {
      parts.push(el.parentElement.previousElementSibling.innerText || "");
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
  const music1 =
    artist.music_link_1 ||
    artist.spotify_url ||
    artist.bandcamp_url ||
    artist.deezer_url ||
    artist.video_1 ||
    artist.epk_url ||
    "";
  const music2 =
    artist.music_link_2 ||
    artist.bandcamp_url ||
    artist.deezer_url ||
    artist.apple_music_url ||
    artist.video_1 ||
    "";
  const epkLink = artist.epk_url || artist.website_url || "";
  const countryPrimary = (artist.country || "Tunisia").split("/")[0].trim();
  const cityPrimary = (artist.city || "Tunis").split("/")[0].trim();
  const mainSocial = artist.main_social || artist.instagram_url || artist.facebook_url || mainWebsite;
  const addSocial = artist.additional_social || artist.facebook_url || artist.video_1 || "";

  // Safety: NEVER auto-fill consent, privacy, marketing opt-ins, fee/payment confirmations, passwords, captchas, or street addresses we don't have
  const isBlockedLabel = (lbl) =>
    /(password|mot de passe|captcha|recaptcha|turnstile|credit card|card number|cvv|iban|bic|routing|ssn|passport|visa number|fee paid|payment|terms|conditions|privacy|rgpd|gdpr|agree|consent|signature|date of birth|birthday|pronoun|cd baby|mama festivals|newsletter|declaration|authoriz)/.test(
      lbl
    );

  // Ordered matching rules (MOST specific first!)
  const resolveValue = (lbl, tag, inputType) => {
    if (!lbl || isBlockedLabel(lbl)) return null;

    // 1. Confirm Email / Email
    if (/\bconfirm\s*e?\s*mail\b/.test(lbl)) {
      return { key: "confirm_email", value: contact.email };
    }
    if (inputType === "email" || /\b(e ?mail|courriel|adresse mail)\b/.test(lbl)) {
      return { key: "email", value: contact.email };
    }

    // 2. Phone / WhatsApp
    if (
      inputType === "tel" ||
      /\b(phone|telephone|tel|mobile|whatsapp|cell|numero)\b/.test(lbl)
    ) {
      return { key: "phone", value: contact.phone };
    }

    // 3. Form-specific scanned questions (Musikfest / Departure / Great Escape / Music Imbizo)
    if (/\b(how long|years? active|actively performing and releasing)\b/.test(lbl)) {
      return artist.years_active ? { key: "years_active", value: artist.years_active } : null;
    }
    if (/\b(what year|year did you begin|year formed|year started)\b/.test(lbl)) {
      return artist.active_since ? { key: "active_since", value: artist.active_since } : null;
    }
    if (/\b(average venue capacity|venue capacity)\b/.test(lbl)) {
      return artist.avg_venue_capacity
        ? { key: "avg_venue_capacity", value: artist.avg_venue_capacity }
        : null;
    }
    if (/\b(outside of your hometown|outside hometown)\b/.test(lbl)) {
      return artist.shows_out_of_hometown
        ? { key: "shows_out_of_hometown", value: artist.shows_out_of_hometown }
        : null;
    }
    if (/\b(shows performed|number of shows|how many shows)\b/.test(lbl)) {
      return artist.shows_last_year
        ? { key: "shows_last_year", value: artist.shows_last_year }
        : null;
    }
    if (/\b(previous or upcoming bookings|recent and upcoming|tell us about.*live performances|tour history)\b/.test(lbl)) {
      return artist.recent_shows ? { key: "recent_shows", value: artist.recent_shows } : null;
    }
    if (/\b(most recent release|recent releases|latest release)\b/.test(lbl)) {
      return artist.latest_release ? { key: "latest_release", value: artist.latest_release } : null;
    }
    if (/\b(media coverage|reviews|interviews|press coverage|press quotes|articles)\b/.test(lbl)) {
      return artist.press_coverage ? { key: "press_coverage", value: artist.press_coverage } : null;
    }
    if (/\b(distinctive|sets you apart|unique)\b/.test(lbl)) {
      return artist.distinctive ? { key: "distinctive", value: artist.distinctive } : null;
    }
    if (/\b(greatest career achievement|milestone|career highlight)\b/.test(lbl)) {
      return artist.milestone ? { key: "milestone", value: artist.milestone } : null;
    }
    if (/\b(business or career goals|goals.*achieve|successful showcase)\b/.test(lbl)) {
      return artist.goals ? { key: "goals", value: artist.goals } : null;
    }
    if (/\b(accessibility)\b/.test(lbl) && tag !== "SELECT") {
      return null; // handled by radio / leave blank if "No"
    }
    if (/\b(additional comments|additional info|anything else|other comments|notes)\b/.test(lbl)) {
      return artist.additional_comments
        ? { key: "additional_comments", value: artist.additional_comments }
        : null;
    }

    // 4. Combined Home City / State / Country (Musikfest)
    if (/\bhome city\b/.test(lbl) && /\bcountry\b/.test(lbl)) {
      return { key: "origin", value: artist.origin || `${cityPrimary}, ${countryPrimary}` };
    }

    // 4.5 Bio BEFORE "press kit" so Musikfest "include a brief bio either here, or in an attached press kit" fills BIO, not URL!
    if (/\b(100\s*words|max\s*100)\b/.test(lbl) && /\b(bio|biography|description)\b/.test(lbl)) {
      return { key: "bio_100", value: artist.bio_100 || artist.bio_short };
    }
    if (tag === "TEXTAREA" && /\b(brief bio|include a brief bio|artist bio|biography|project description)\b/.test(lbl)) {
      return { key: "bio_long", value: artist.bio_long || artist.bio_short };
    }

    // 5. Music & Media URLs (specific first!)
    if (/\b(primary music|music link 1|1 2 links to your music|link to a track)\b/.test(lbl)) {
      const val =
        /\b1 2 links\b/.test(lbl) && music2 && music2 !== music1
          ? `${music1}\n${music2}`
          : music1;
      return val ? { key: "music_link_1", value: val } : null;
    }
    if (/\b(additional music|music link 2|second music|second track)\b/.test(lbl)) {
      return music2 ? { key: "music_link_2", value: music2 } : null;
    }
    if (/\b(instagram|insta|\big\b)\b/.test(lbl)) {
      return artist.instagram_url ? { key: "instagram", value: artist.instagram_url } : null;
    }
    if (/\b(facebook|\bfb\b)\b/.test(lbl)) {
      return artist.facebook_url ? { key: "facebook", value: artist.facebook_url } : null;
    }
    if (/\b(tiktok|tik tok)\b/.test(lbl)) {
      return null; // never invent TikTok
    }
    if (/\b(bandcamp)\b/.test(lbl)) {
      return artist.bandcamp_url ? { key: "bandcamp", value: artist.bandcamp_url } : null;
    }
    if (/\b(deezer)\b/.test(lbl)) {
      return artist.deezer_url ? { key: "deezer", value: artist.deezer_url } : null;
    }
    if (/\b(apple music|itunes)\b/.test(lbl)) {
      return artist.apple_music_url
        ? { key: "apple_music", value: artist.apple_music_url }
        : null;
    }
    if (/\b(spotify|streaming)\b/.test(lbl)) {
      return artist.spotify_url ? { key: "spotify", value: artist.spotify_url } : null;
    }
    if (/\b(soundcloud)\b/.test(lbl)) {
      return null; // never put Spotify in a dedicated SoundCloud box
    }
    if (/\b(mp3|audio download|audio folder)\b/.test(lbl)) {
      const mp3Val = artist.mp3_folder_url || music1;
      return mp3Val ? { key: "audio", value: mp3Val } : null;
    }
    if (/\b(audio|music link|listen|track|song|sample)\b/.test(lbl)) {
      return music1 ? { key: "audio", value: music1 } : null;
    }
    if (/\b(video 2|second video|live video 2)\b/.test(lbl)) {
      return secondVideo ? { key: "video_2", value: secondVideo } : null;
    }
    if (/\b(youtube)\b/.test(lbl)) {
      const isYT = (u) => /youtube\.com|youtu\.be/i.test(String(u || ""));
      const ytUrl = isYT(firstVideo) ? firstVideo : isYT(secondVideo) ? secondVideo : firstVideo;
      return ytUrl ? { key: "youtube", value: ytUrl } : null;
    }
    if (/\b(vimeo|video|live footage|performance link|reel|clip)\b/.test(lbl)) {
      return firstVideo ? { key: "video_1", value: firstVideo } : null;
    }
    if (/\b(epk|press kit|electronic press|one sheet|dossier de presse|bio pdf|media kit)\b/.test(lbl)) {
      return epkLink ? { key: "epk", value: epkLink } : null;
    }
    if (/\b(photo|press photo|high res|image link|promotional image)\b/.test(lbl)) {
      return artist.photo_url ? { key: "photo", value: artist.photo_url } : null;
    }
    if (/\b(main social|primary social)\b/.test(lbl)) {
      return mainSocial ? { key: "main_social", value: mainSocial } : null;
    }
    if (/\b(additional social|other social|secondary social)\b/.test(lbl)) {
      return addSocial ? { key: "additional_social", value: addSocial } : null;
    }
    if (/\b(social|socials|reseaux)\b/.test(lbl)) {
      return mainSocial ? { key: "social", value: mainSocial } : null;
    }
    if (
      inputType === "url" ||
      /\b(website|web site|site web|homepage|url|portfolio)\b/.test(lbl)
    ) {
      return mainWebsite ? { key: "website", value: mainWebsite } : null;
    }

    // 6. Artist / Band / Performer Name (BEFORE generic "name"!)
    if (
      /\b(artist|band|act|group|ensemble|project|performer|groupe|projet|nom artistique|stage name|musician name|company act)\b/.test(
        lbl
      ) &&
      /\b(name|nom|title|titre)\b/.test(lbl) &&
      !/\b(relation|relationship|contact|release)\b/.test(lbl)
    ) {
      return { key: "artist_name", value: artist.name };
    }

    // 7. Relationship to artist / Submitter relation / Role
    if (/\b(relation|relationship|submitter relation)\b/.test(lbl)) {
      return {
        key: "relationship",
        value: tag === "SELECT" ? artist.relationship_simple || "Manager" : artist.role_title,
      };
    }
    if (/\b(role|position|job title|fonction|titre du poste)\b/.test(lbl)) {
      return { key: "role", value: artist.role_title };
    }

    // 8. Organization / Company / Management / Agency
    if (/\b(organization|organisation|agency|agence|management|company|societe|structure|association)\b/.test(lbl)) {
      return { key: "organization", value: contact.organization };
    }

    // 9. Contact First / Last / Full Name
    if (/\b(first name|firstname|given name|prenom)\b/.test(lbl)) {
      return { key: "first_name", value: contact.first_name };
    }
    if (/\b(last name|lastname|surname|family name|nom de famille)\b/.test(lbl)) {
      return { key: "last_name", value: contact.last_name };
    }
    if (/\b(contact name|contact person|your name|full name|representative|submitter|applicant|nom complet|votre nom|booking contact|name)\b/.test(lbl)) {
      if (/\b(artist|band|performer|group|release|venue|street)\b/.test(lbl)) return null;
      return { key: "contact_name", value: contact.full_name };
    }

    // 10. Act Type (select)
    if (/\b(act type|type of act)\b/.test(lbl)) {
      return { key: "act_type", value: artist.act_type || "Band or ensemble" };
    }

    // 11. Geography (Nationality vs Residence vs Province vs City vs Origin)
    if (/\b(nationality)\b/.test(lbl)) {
      return { key: "nationality", value: artist.nationality || countryPrimary };
    }
    if (/\b(country of current residence|current residence|residence country)\b/.test(lbl)) {
      return { key: "residence_country", value: artist.residence_country || countryPrimary };
    }
    if (/\b(province|state)\b/.test(lbl)) {
      return artist.state_province
        ? { key: "state_province", value: artist.state_province }
        : null;
    }
    if (/\b(city|ville|town|base city|hometown)\b/.test(lbl)) {
      return { key: "city", value: cityPrimary };
    }
    if (/\b(country|pays|nation|territory)\b/.test(lbl)) {
      return { key: "country", value: countryPrimary };
    }
    if (/\b(origin|based in|location|provenance|where are you from)\b/.test(lbl)) {
      return { key: "origin", value: artist.origin || `${cityPrimary}, ${countryPrimary}` };
    }

    // 12. Lineup / Band Size / Musicians Count
    if (/\b(how many performers|how many people|number of|band size|musicians|members|on stage|effectif|players|pieces)\b/.test(lbl)) {
      if (inputType === "number") {
        return artist.stage_count ? { key: "stage_count", value: artist.stage_count } : null;
      }
      const val =
        /\bon stage\b/.test(lbl) || /\bmax\s*5\b/.test(lbl)
          ? artist.stage_count
          : artist.lineup || artist.stage_count;
      return val ? { key: "lineup", value: val } : null;
    }
    if (/\b(touring|traveling|travelling|party size|delegation)\b/.test(lbl)) {
      return artist.touring_count ? { key: "touring_count", value: artist.touring_count } : null;
    }
    if (/\b(lineup|line up|instrumentation|instruments|formation|composition)\b/.test(lbl)) {
      return { key: "lineup", value: artist.lineup };
    }

    // 13. Set duration
    if (/\b(duration|set length|length|minutes|duree|temps de scene)\b/.test(lbl)) {
      return { key: "duration", value: artist.set_duration };
    }

    // 14. Genre / Style
    if (/\b(genre|style|music type|category|categorie|musical|discipline)\b/.test(lbl)) {
      return { key: "genre", value: artist.genre };
    }

    // 15. Language
    if (/\b(language|langue|sung in)\b/.test(lbl)) {
      return { key: "language", value: artist.languages || "Arabic / Instrumental" };
    }

    // 16. Technical / Backline / Rider
    if (/\b(tech|technical|rider|backline|stage plot|fiche technique|besoins techniques|equipment)\b/.test(lbl)) {
      return { key: "tech", value: artist.tech };
    }

    // 17. Fee Range / Guarantee
    if (/\b(fee range|average performance fee|fee|cachet|guarantee|honorarium|compensation)\b/.test(lbl)) {
      if (inputType === "number") return null;
      return { key: "fee", value: artist.fee };
    }

    // 18. Bio — word-limit aware! (max 100 words -> bio_100, short -> bio_short, long/250 -> bio_long)
    if (/\b(100\s*words|max\s*100)\b/.test(lbl) && /\b(bio|biography|description)\b/.test(lbl)) {
      return { key: "bio_100", value: artist.bio_100 || artist.bio_short };
    }
    if (/\b(short bio|brief|summary|elevator|tagline|one liner|teaser|bio courte)\b/.test(lbl)) {
      return { key: "bio_short", value: artist.bio_short };
    }
    if (/\b(bio|biography|artist bio|project description|about|story|presentation)\b/.test(lbl)) {
      return { key: "bio_long", value: artist.bio_long || artist.bio_short };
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
    if (fieldKey === "country" || fieldKey === "nationality" || fieldKey === "residence_country") {
      if (target.includes("tunisia")) candidates.push("tunisie", "tn", "tun");
      if (target.includes("france")) candidates.push("fr", "fra");
      if (target.includes("united states")) candidates.push("usa", "us", "united states of america");
    }
    if (fieldKey === "act_type") {
      if (target.includes("solo")) candidates.push("solo", "solo artist", "individual");
      else if (target.includes("duo")) candidates.push("duo");
      else candidates.push("band", "group", "ensemble");
    }
    if (fieldKey === "relationship") {
      candidates.push("manager", "booking agent", "agent", "representative", "other");
    }
    if (fieldKey === "genre") {
      target.split(/\s+/).forEach((w) => {
        if (w.length >= 4) candidates.push(w);
      });
      candidates.push("world", "jazz", "hip hop", "reggae", "fusion", "international", "other");
    }

    for (const c of candidates) {
      const hit = opts.find((o) => norm(o.text) === c || norm(o.value) === c);
      if (hit) return hit;
    }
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

  // 2) Safe factual Yes/No radio resolver (NEVER touches legal, marketing, travel-budget, or consent!)
  const resolveYesNo = (questionText) => {
    if (isBlockedLabel(questionText)) return null;
    if (/\b(performed for artsquest|musikfest before|canadian music week|performed at.*departure)\b/.test(questionText)) {
      return "no";
    }
    if (/\b(accessibility)\b/.test(questionText)) {
      return (artist.accessibility || "No").toLowerCase();
    }
    if (/\b(professional representation|have a manager|representation)\b/.test(questionText)) {
      return (artist.has_representation || "").toLowerCase() || null;
    }
    if (/\b(live shows in the last 12 months|played.*last 12 months)\b/.test(questionText)) {
      return (artist.played_last_12_months || "").toLowerCase() || null;
    }
    if (/\b(released any music in the last 12 months|released.*last 12 months)\b/.test(questionText)) {
      return (artist.released_last_12_months || "").toLowerCase() || null;
    }
    return null;
  };

  // Native radio groups
  const seenRadioNames = new Set();
  document.querySelectorAll('input[type="radio"]').forEach((r) => {
    if (!r.name || seenRadioNames.has(r.name)) return;
    seenRadioNames.add(r.name);
    const group = r.closest("fieldset, .fsCell, .gfield, .wpforms-field, .form-group, .form-line");
    if (!group) return;
    const qText = norm(
      (group.querySelector("legend, .fsLabel, .gfield_label, .wpforms-field-label, label, h3, h4") || {})
        .innerText || ""
    );
    const radios = Array.from(group.querySelectorAll(`input[type="radio"][name="${CSS.escape(r.name)}"]`));
    if (radios.some((x) => x.checked) && !overwrite) return;

    const yn = resolveYesNo(qText);
    if (yn) {
      const target = radios.find((x) => norm(getLabelText(x)) === yn || norm(x.value) === yn);
      if (target && isVisible(target)) {
        target.click();
        markFilled(target.closest("label") || target);
        filled.push({ field: "yesno", label: `${qText.slice(0, 22)} → ${yn}` });
      }
      return;
    }
    if (/\b(act type|type of act)\b/.test(qText) && artist.act_type) {
      const targetVal = norm(artist.act_type);
      const target = radios.find((x) => norm(getLabelText(x)).includes(targetVal.split(" ")[0]));
      if (target && isVisible(target)) {
        target.click();
        markFilled(target.closest("label") || target);
        filled.push({ field: "act_type", label: artist.act_type });
      }
    }
  });

  // 3) Google Forms ARIA radio/checkbox matching (Music Imbizo, T.U. Jazz)
  const genreTokens = norm(artist.genre).split(/\s+/).filter((w) => w.length >= 4);
  document.querySelectorAll('[role="checkbox"], [role="radio"]').forEach((node) => {
    const gfItem = node.closest('[role="listitem"]');
    if (!gfItem) return;
    const heading = norm(
      (gfItem.querySelector('[role="heading"], .M7eMe, .freebirdFormviewerComponentsQuestionBaseTitle') || {})
        .innerText || ""
    );
    if (!heading || isBlockedLabel(heading)) return;
    const optText = norm(node.getAttribute("data-value") || node.getAttribute("aria-label") || "");
    if (!optText) return;
    const already = node.getAttribute("aria-checked") === "true";

    // Yes/No factual questions
    const yn = resolveYesNo(heading);
    if (yn && optText === yn && !already) {
      node.click();
      markFilled(node);
      filled.push({ field: "gf_yesno", label: yn });
      return;
    }
    // Type of act
    if (/\b(type of act|act type)\b/.test(heading) && artist.act_type && !already) {
      const keyWord = norm(artist.act_type).split(" ")[0];
      if (optText.includes(keyWord)) {
        node.click();
        markFilled(node);
        filled.push({ field: "act_type", label: optText });
      }
      return;
    }
    // Relationship to the act
    if (/\b(relationship to the act|relationship)\b/.test(heading) && !already) {
      const targetRel = norm(artist.relationship_simple || "manager");
      if (optText === targetRel || optText.includes(targetRel)) {
        node.click();
        markFilled(node);
        filled.push({ field: "relationship", label: optText });
      }
      return;
    }
    // Music Imbizo goals
    if (/\b(help you achieve)\b/.test(heading) && artist.imbizo_goals && !already) {
      if (optText.includes("festival or venue bookings")) {
        node.click();
        markFilled(node);
        filled.push({ field: "imbizo_goals", label: optText });
      }
      return;
    }
    // Genre checkboxes
    if (/(genre|style|category|categorie)/.test(heading) && genreTokens.length && !already) {
      if (genreTokens.some((tok) => optText.includes(tok))) {
        node.click();
        markFilled(node);
        filled.push({ field: "genre_choice", label: optText });
      }
    }
  });

  // 4) Standard HTML genre checkboxes ONLY inside a genre group
  if (genreTokens.length) {
    document.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      if (!isVisible(cb) || cb.checked) return;
      const lbl = getLabelText(cb);
      if (isBlockedLabel(lbl)) return;
      const group = cb.closest("fieldset, .fsCell, .gfield, .wpforms-field, .form-group");
      const groupText = group
        ? norm((group.querySelector("legend, .fsLabel, .gfield_label, .wpforms-field-label, label, h3, h4") || {}).innerText || "")
        : "";
      if (!/(genre|style)/.test(groupText)) return;
      if (genreTokens.some((tok) => lbl.includes(tok))) {
        cb.click();
        markFilled(cb);
        filled.push({ field: "genre_cb", label: lbl.slice(0, 30) });
      }
    });
  }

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
