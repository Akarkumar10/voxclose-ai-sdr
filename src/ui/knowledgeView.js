import { saveKB, resetKB } from '../services/storage.js';

export function renderKnowledgeView({ container, getKB, setKB, notify }) {
  function draw() {
    const kb = getKB();
    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Central Product Knowledge Base</h2>
            <p class="card-subtitle">The voice agent grounds every pitch, pricing quote, and objection rebuttal strictly in this JSON configuration.</p>
          </div>
          <div style="display:flex; gap:8px;">
            <button id="kb-reset-btn" class="btn btn-secondary btn-sm">Reset Default</button>
            <button id="kb-save-btn" class="btn btn-primary btn-sm">Save &amp; Sync Agent</button>
          </div>
        </div>

        <div class="form-group">
          <label for="kb-company">Company Name</label>
          <input id="kb-company" class="input" value="${kb.companyName}" />
        </div>
        <div class="form-group">
          <label for="kb-product">Product Name</label>
          <input id="kb-product" class="input" value="${kb.productName}" />
        </div>
        <div class="form-group">
          <label for="kb-tagline">Positioning Statement</label>
          <textarea id="kb-tagline" class="input" rows="2">${kb.tagline}</textarea>
        </div>
        <div class="form-group">
          <label for="kb-json">Full Knowledge Base JSON (Pricing, Verified Case Studies, Objection Playbooks)</label>
          <textarea id="kb-json" class="input" rows="16" style="font-family:monospace; font-size:12px;">${JSON.stringify(kb, null, 2)}</textarea>
        </div>
      </div>
    `;

    container.querySelector('#kb-save-btn').addEventListener('click', () => {
      try {
        const parsed = JSON.parse(container.querySelector('#kb-json').value);
        parsed.companyName = container.querySelector('#kb-company').value.trim() || parsed.companyName;
        parsed.productName = container.querySelector('#kb-product').value.trim() || parsed.productName;
        parsed.tagline = container.querySelector('#kb-tagline').value.trim() || parsed.tagline;
        saveKB(parsed);
        setKB(parsed);
        draw();
        notify('Knowledge Base updated and synced to AI Sales Agent.');
      } catch (err) {
        notify(`Invalid JSON syntax: ${err.message}`);
      }
    });

    container.querySelector('#kb-reset-btn').addEventListener('click', () => {
      const def = resetKB();
      setKB(def);
      draw();
      notify('Knowledge Base restored to RevPulse AI default.');
    });
  }

  draw();
  return { refresh: draw };
}
