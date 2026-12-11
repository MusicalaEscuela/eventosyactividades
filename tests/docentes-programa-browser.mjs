import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { buildTeacherProgramme } from '../src/docentes-programa.js';

const event = { id: 'muestra', setlist: { orden: ['cancelled', 'approved'], obras: { approved: ['Segunda', 'Primera'] } } };
const entries = [
  { id: 'approved', estudianteGrupo: 'Estudiante de otra ficha', estado: 'Pendiente', repertorios: ['Primera', 'Segunda'], invitadosCantidad: 3 },
  { id: 'cancelled', estudianteGrupo: 'Estudiante cancelado', estado: 'Cancelado', repertorio: 'Obra cancelada' },
  { id: 'pending', estudianteGrupo: 'Estudiante pendiente', estado: 'Pendiente', repertorio: 'Obra pendiente' },
  { id: 'accepted', estudianteGrupo: 'Estudiante confirmado', invitacionEstado: 'Aceptada', repertorio: 'Otra obra' }
];
const programme = buildTeacherProgramme(event, entries, [{ estado: 'Confirmado', confirmaciones: { p01: 'approved', p02: 'cancelled' } }]);
assert.deepEqual(programme, [
  { nombre: 'Estudiante de otra ficha', obras: ['Segunda', 'Primera'], turno: 2 },
  { nombre: 'Estudiante confirmado', obras: ['Otra obra'], turno: null }
]);

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || `${homedir()}/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright`);
const browser = await chromium.launch({ headless: true, channel: 'msedge' });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const token = 'a'.repeat(64);
const root = process.env.TEST_URL || 'http://127.0.0.1:4173';
await page.route('**/src/firebase-config.js*', route => route.fulfill({ contentType: 'text/javascript', path: fileURLToPath(new URL('./firebase-mock.js', import.meta.url)) }));
await page.addInitScript(({ token, programme }) => {
  sessionStorage.setItem('annual-test-store', JSON.stringify([
    ['convocatoriasDocentes/muestra', { eventoId: 'muestra', titulo: 'Muestra de prueba', abierta: true, cierreAt: Date.now() + 3600000 }],
    [`fichasDocentes/${token}`, { eventoId: 'muestra', revision: 1, estado: 'Borrador', docenteId: 'docente1', docenteNombre: 'Docente Uno', revocada: false }],
    [`fichasDocentes/${token}/consulta/programa`, { presentaciones: programme }]
  ]));
}, { token, programme });

try {
  await page.goto(`${root}/docentes.html#ficha=${token}`);
  await page.getByText('Presentaciones confirmadas de esta muestra', { exact: true }).click({ timeout: 10000 });
  const view = page.locator('#teacherProgramme');
  assert.deepEqual(await view.getByRole('rowheader').allTextContents(), programme.map(row => row.nombre));
  assert.deepEqual(await view.locator('tbody td').allTextContents(), ['2', 'SegundaPrimera', 'Por definir', 'Otra obra']);
  await page.locator('[name="asistencia"]').selectOption('Sí');
  await page.evaluate(token => window.testStore.set(`fichasDocentes/${token}/consulta/programa`, {
    presentaciones: [{ nombre: 'Nueva confirmación', obras: ['Nueva obra'], turno: null }]
  }), token);
  await view.getByRole('rowheader', { name: 'Nueva confirmación' }).waitFor({ timeout: 10000 });
  assert.equal(await view.getByRole('columnheader', { name: 'Turno' }).count(), 0);
  assert.equal(await page.locator('[name="asistencia"]').inputValue(), 'Sí');
  assert.deepEqual(errors, []);
  console.log('PASS: confirmed programme, saved order, live updates and unchanged form edits.');
} finally {
  await browser.close();
}
