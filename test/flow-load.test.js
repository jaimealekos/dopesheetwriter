// Pruebas del flujo de carga: solo los arrastres con ficheros activan la capa de soltado.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createLoadFlow } from '../renderer/flow-load.js';

// Documento mínimo: guarda los manejadores globales y los despacha a mano.
function fakeDocument() {
  const handlers = new Map();
  return {
    addEventListener(type, handler) {
      if (!handlers.has(type)) handlers.set(type, []);
      handlers.get(type).push(handler);
    },
    dispatch(type, event = {}) {
      const full = {
        type,
        preventDefault() {},
        target: { closest: () => null },
        ...event,
      };
      for (const handler of handlers.get(type) ?? []) handler(full);
    },
  };
}

function loadFlowHarness() {
  const toggles = [];
  const warnings = [];
  const flow = createLoadFlow({
    state: {},
    dsw: { pathForFile: (file) => file.name },
    banner: { showWarning: (copy) => warnings.push(copy), clear() {}, showError() {} },
    home: { setGlobalDragover: (active) => toggles.push(`home ${active}`) },
    player: {},
    filmstrip: {},
    toasts: {},
    headerFields: {},
    isWorkspaceVisible: () => true,
    dropOverlay: { classList: { toggle: (name, on) => toggles.push(`${name} ${on}`) } },
  });
  return { flow, toggles, warnings };
}

function withDocument(run) {
  globalThis.document = fakeDocument();
  run(globalThis.document);
}

test('solo el arrastre de ficheros enseña la capa de soltado', () => {
  withDocument((doc) => {
    const { flow, toggles } = loadFlowHarness();
    flow.attachDropTargets();

    doc.dispatch('dragenter', { dataTransfer: { types: ['text/plain'] } });
    assert.deepEqual(toggles, []);

    doc.dispatch('dragenter', { dataTransfer: { types: ['Files'] } });
    assert.deepEqual(toggles, ['is-visible true']);

    doc.dispatch('drop', { dataTransfer: { types: ['Files'], files: [] } });
    assert.deepEqual(toggles, ['is-visible true', 'is-visible false']);
  });
});

test('soltar algo sin ficheros no reparte nada', () => {
  withDocument((doc) => {
    const { flow, warnings } = loadFlowHarness();
    flow.attachDropTargets();

    doc.dispatch('drop', { dataTransfer: { types: ['text/plain'] } });
    assert.equal(warnings.length, 0);
  });
});

test('un fichero no válido soltado avisa', () => {
  withDocument((doc) => {
    const { flow, warnings } = loadFlowHarness();
    flow.attachDropTargets();

    doc.dispatch('drop', {
      dataTransfer: { types: ['Files'], files: [{ name: 'notes.txt' }] },
    });
    assert.equal(warnings.length, 1);
  });
});
