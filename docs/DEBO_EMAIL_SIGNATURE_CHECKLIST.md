# DEBO Email Signature & Pre-Flight Checklist (`R-040`, `R-059`, `R-061`)

> Canonical source of truth also lives in Supabase `public.debo_agent_skills` (`skill_id = 'booking-email-debo'`, updated `2026-12-24`).
> **Do NOT reuse email bodies (`R-059`)** — only reuse the signature block and checklist below.

## 1. Why the logo was previously omitted
`booking-email-debo` already existed in Supabase with `R-040` and `R-061`, but it was not queried before drafting. Writing a fresh email from scratch dropped the logo URL, the exact `R-040` role title (`Founder and President of DEBO`), and `+33 6 75 87 17 96`.

## 2. Permanent fix (active as of `2026-12-24`)
- Supabase `public.debo_agent_skills` (`booking-email-debo`) updated with standing rules #13–#18, including the **mandatory pre-flight check**: query `booking-email-debo` BEFORE writing any draft.
- Gmail drafts always use the publicly hosted transparent PNG `https://debo-dashboard.vercel.app/debo-logo.png` (`debo-dashboard/public/debo-logo.png`, 1647×881 RGBA red stencil on transparent, master file Dropbox `/DEBO JumpOff System/04 Equipe/DEBO_LOGO.png`).
  - **Do NOT** wrap the logo in a link to `debo-dashboard.vercel.app` (internal admin dashboard).
  - **Do NOT** use `data:image/png;base64` in Gmail (Gmail strips it); base64 is only for local HTML previews.
  - **Do NOT** attach the logo as a separate file or use Dropbox share links.

## 3. Canonical HTML signature block
Replace `ROLE_TITLE` with the exact `R-040` title for the email context:
- **DEBO general:** `Founder and President of <span style="color:#c52025; font-weight:600;">DEBO</span>`
- **ERKEZ Hiphop:** `Founder / Producer / Project Manager`
- **Other booked projects:** `Manager / Booking Agent`
- **Internal project-team emails (`R-054`):** signed `Pigeon — DEBO` (introduce yourself only on the very first email to a contact)

```html
<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid #e7e3db; width:100%;">
  <tr>
    <td valign="middle" style="padding:16px 16px 0 0; width:108px;">
      <img src="https://debo-dashboard.vercel.app/debo-logo.png" alt="DEBO" width="98" style="display:block; width:98px; height:auto; border:0;" />
    </td>
    <td valign="middle" style="padding:16px 0 0 16px; border-left:2px solid #c52025; font-size:13.5px; line-height:1.5; color:#444444;">
      <strong style="color:#111111; font-size:14.5px;">Mohamed Seddik KEKLI</strong><br />
      ROLE_TITLE<br />
      <a href="tel:+33675871796" style="color:#555555; text-decoration:none;">+33 6 75 87 17 96</a>
      &nbsp;&middot;&nbsp;
      <a href="mailto:seddik.kekli@gmail.com" style="color:#555555; text-decoration:none;">seddik.kekli@gmail.com</a>
    </td>
  </tr>
</table>
```

## 4. Mandatory pre-flight checklist before showing ANY draft
1. `body_html` present (`multipart/alternative`, airy line-height `1.6–1.7`, `max-width:600px`) — never plain-text only.
2. Official DEBO logo `<img>` present at `width="98"` (NOT wrapped in dashboard link, NOT missing).
3. Exact `R-040` name, title, and phone (`+33 6 75 87 17 96`).
4. Every URL rendered as clean clickable `<a href="...">label</a>` — zero raw URLs.
5. Humble, natural wording — zero superlatives (`"largest"`, `"oldest"`), zero robotic phrases (`"our updated general portfolio"`).
6. Zero monetary amounts unless explicitly requested; zero `"Schengen visa"` wording (ask for an official support letter); ask for how many team members travel is covered.
7. Zero internal DEBO IDs (`DEBO-00xx`, `R-0xx`) in external emails.
8. One email reviewed at a time — **never call `send_draft` without explicit user `send` approval**.
