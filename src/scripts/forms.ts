/**
 * The site's own forms (product info request, holiday survey), replacing Gravity Forms.
 *
 * With PUBLIC_FORM_ENDPOINT set (rendered as data-endpoint), a form is POSTed there as
 * multipart data. Without one it opens a pre-filled email to the general mailbox, so the
 * form still reaches the company from a purely static host. A hidden honeypot field
 * quietly drops bot submissions.
 */
export function initForms() {
  for (const form of Array.from(document.querySelectorAll<HTMLFormElement>('form[data-site-form]'))) {
    const status = form.querySelector<HTMLElement>('[data-form-status]');
    const submit = form.querySelector<HTMLButtonElement>('[type="submit"]');
    const say = (tone: 'ok' | 'error' | 'info', text: string) => {
      if (!status) return;
      status.hidden = false;
      status.dataset.tone = tone;
      status.textContent = text;
    };

    // Context from the button that opened the surrounding dialog (for example a brand page).
    form.closest('dialog')?.addEventListener('dialog:open', (e) => {
      const detail = (e as CustomEvent<Record<string, string>>).detail || {};
      const details = form.querySelector<HTMLTextAreaElement>('textarea[name="details"]');
      if (details && detail.product && !details.value) details.value = `${detail.product}: `;
      if (status) status.hidden = true;
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      if (String(data.get('website_url') || '')) { say('ok', form.dataset.success || 'Thank you.'); form.reset(); return; }
      data.delete('website_url');
      const subject = form.dataset.subject || 'Website enquiry';
      data.set('_subject', subject);
      data.set('_page', location.href);
      const endpoint = form.dataset.endpoint;

      if (endpoint) {
        submit?.setAttribute('disabled', '');
        say('info', 'Sending…');
        try {
          const res = await fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
          if (!res.ok) throw new Error(String(res.status));
          say('ok', form.dataset.success || 'Thank you. We will be in touch shortly.');
          form.reset();
        } catch {
          say('error', `Something went wrong sending the form. Please email ${form.dataset.fallback} or call us.`);
        } finally {
          submit?.removeAttribute('disabled');
        }
        return;
      }

      // Email fallback: one "Label: value" line per answered field.
      const lines: string[] = [];
      for (const el of Array.from(form.elements) as HTMLInputElement[]) {
        if (!el.name || el.name.startsWith('_') || el.name === 'website_url' || el.type === 'submit') continue;
        if ((el.type === 'radio' || el.type === 'checkbox') && !el.checked) continue;
        if (!el.value.trim()) continue;
        const label = el.dataset.label || el.closest('.field')?.querySelector('span, legend')?.textContent?.replace('*', '').trim() || el.name;
        lines.push(`${label}: ${el.value.trim()}`);
      }
      lines.push('', `Sent from ${location.href}`);
      const mailto = `mailto:${form.dataset.fallback}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
      window.location.href = mailto;
      say('ok', `Your email app should open with your details filled in. If it doesn’t, email ${form.dataset.fallback}.`);
    });
  }
}
