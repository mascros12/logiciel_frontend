import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  addBlock,
  attachBlockToDay,
  blockTitle,
  carnetPdfFilename,
  canEditCarnet,
  keepLocalAfterConflict,
  keepLocalAfterNetworkError,
  loadEditor,
  markRemoved,
  moveDayEntry,
  documentFromPublic,
  formatDateFr,
  hideFromDayBreakdown,
  formatDuration,
  establishmentRouteTitle,
  excursionRouteTitle,
  itineraryRoutes,
  zoneActivityTitle,
  zoneRouteTitle,
  organisationRows,
  pageAssetId,
  previewOf,
  practicalSections,
  previewText,
  recommendationLines,
  sectionPending,
  publicationLabel,
  reorderListed,
  rentalNoticeText,
  setRentalNotice,
  reorderVisible,
  setCoords,
  setDate,
  setPageAsset,
  setText,
  setVisible,
  shouldWarnOnLeave,
  sourceStatusLabel,
  toDraftWrite,
  blockIssueIds,
  validateDocument,
  warningText,
  withDocument,
} from './carnet-document.ts';
import type {
  BlockType,
  CarnetBlock,
  CarnetDocument,
  CarnetView,
  PublicCarnet,
  PublicEntry,
} from '../models/carnet.model.ts';

function text(value: string | null, generated: string | null = value) {
  return {
    value,
    generated_value: generated,
    origin: value === generated ? 'generated' as const : 'edited' as const,
  };
}

function sample(): CarnetDocument {
  return {
    locale: 'fr',
    schema_version: 1,
    blocks: [
      {
        id: 'cover-1',
        type: 'cover',
        position: 0,
        visible: true,
        removed: false,
        manual: false,
        source_detail_id: null,
        product_kind: null,
        product_id: null,
        content: { title: text('Voyage Martin'), subtitle: text('Jean') },
      },
      {
        id: 'day-1',
        type: 'day',
        position: 1,
        visible: true,
        removed: false,
        manual: false,
        source_detail_id: null,
        product_kind: null,
        product_id: null,
        content: {
          on_date: text('2026-03-20'),
          title: text(null),
          notes: text(null),
          entries: [
            { block_id: 'hotel-1', role: 'stay' },
            { block_id: 'act-included', role: 'included' },
          ],
          generated_entries: [
            { block_id: 'hotel-1', role: 'stay' },
            { block_id: 'act-included', role: 'included' },
          ],
          entries_origin: 'generated',
        },
      },
      {
        id: 'day-2',
        type: 'day',
        position: 2,
        visible: true,
        removed: false,
        manual: false,
        source_detail_id: null,
        product_kind: null,
        product_id: null,
        content: {
          on_date: text('2026-03-21'),
          title: text(null),
          notes: text(null),
          entries: [],
          generated_entries: [],
          entries_origin: 'generated',
        },
      },
      {
        id: 'hotel-1',
        type: 'hotel',
        position: 3,
        visible: true,
        removed: false,
        manual: false,
        source_detail_id: 'detail-hotel',
        product_kind: 'hotel',
        product_id: 'prod-1',
        content: {
          public_name: text('Hôtel Arco'),
          description_fr: text('Texte français'),
          description_es: text('Texto español'),
          check_in: text('2026-03-20'),
          schedule: text('9h30'),
          coordinates: {
            latitude: '10.12345',
            longitude: '-85.12345',
            origin: 'generated',
            generated_latitude: '10.12345',
            generated_longitude: '-85.12345',
          },
          link: text(null),
          notes: text(null),
          rooms: [{
            id: 'room-1',
            room_id: 'r1',
            public_name: text('Bungalow'),
            quantity: { value: 1, origin: 'generated', generated_value: 1 },
            description_fr: text('Chambre'),
            description_es: text('Habitación'),
            recommendation_fr: text(null),
            manual: false,
            removed: false,
          }],
        },
      },
      {
        id: 'act-included',
        type: 'activity',
        position: 4,
        visible: true,
        removed: false,
        manual: false,
        source_detail_id: 'detail-act',
        product_kind: 'activity',
        product_id: null,
        content: {
          public_name: text('Ponts'),
          description_fr: text('Inclus dans l\'hôtel'),
          description_es: text('Incluida'),
          schedule: text('9h30'),
        },
      },
      {
        id: 'note-hidden',
        type: 'note',
        position: 5,
        visible: false,
        removed: false,
        manual: true,
        source_detail_id: null,
        product_kind: null,
        product_id: null,
        content: { heading: text('Secret'), body: text('Ne pas montrer') },
      },
    ],
  };
}

function view(document: CarnetDocument): CarnetView {
  return {
    id: 'carnet-1',
    file_aa_id: 'file-1',
    status: 'draft',
    created_at: '2026-10-14T12:00:00Z',
    updated_at: '2026-10-14T12:00:00Z',
    draft: {
      lock_version: 3,
      source_fingerprint: 'abc',
      updated_at: '2026-10-14T12:00:00Z',
      document,
      warnings: [{ code: 'content_fr_missing', message: 'interno', source_detail_id: null }],
    },
    publication: {
      revision_number: null,
      published_at: null,
      link_state: 'absent',
      draft_matches_current: false,
    },
  };
}

describe('carnet editor document', () => {
  it('distingue el trayecto entre zonas del trayecto entre hoteles', () => {
    const content = {
      mode: 'zone_to_zone',
      origin_zone: text('San José'),
      destination_zone: text('Tortuguero'),
      origin_lodging: text('Sleep Inn'),
      destination_lodging: text('Aninga'),
      origin_place: text('Sleep Inn'),
      destination_place: text('Aninga'),
    };
    assert.equal(blockTitle({ type: 'itinerary_route', content } as never), 'San José – Tortuguero');
    assert.equal(
      blockTitle({ type: 'itinerary_route', content: { ...content, mode: 'place_to_place' } } as never),
      'Sleep Inn – Aninga',
    );
  });

  it('muestra la acción solo a admin y operaciones', () => {
    assert.equal(canEditCarnet('admin'), true);
    assert.equal(canEditCarnet('operaciones'), true);
    assert.equal(canEditCarnet('comercial'), false);
    assert.equal(canEditCarnet('admin_proveedores'), false);
    assert.equal(canEditCarnet(null), false);
  });

  it('edita textos, fechas y horarios conservando la referencia', () => {
    let document = setText(sample(), 'hotel-1', 'public_name', 'Nouveau nom');
    document = setDate(document, 'hotel-1', 'check_in', '2026-04-02');
    document = setText(document, 'act-included', 'schedule', '10h00');
    const hotel = document.blocks.find((block) => block.id === 'hotel-1')!;
    assert.equal((hotel.content['public_name'] as { value: string }).value, 'Nouveau nom');
    assert.equal((hotel.content['public_name'] as { origin: string }).origin, 'edited');
    assert.equal((hotel.content['public_name'] as { generated_value: string }).generated_value, 'Hôtel Arco');
    assert.equal(hotel.source_detail_id, 'detail-hotel');
    assert.equal((hotel.content['check_in'] as { value: string }).value, '2026-04-02');
    const activity = document.blocks.find((block) => block.id === 'act-included')!;
    assert.equal((activity.content['schedule'] as { value: string }).value, '10h00');
    document = setText(document, 'hotel-1', 'public_name', 'Hôtel Arco');
    const restored = document.blocks.find((block) => block.id === 'hotel-1')!;
    assert.equal((restored.content['public_name'] as { origin: string }).origin, 'generated');
  });

  it('edita coordenadas y rechaza pares inválidos o enlaces peligrosos', () => {
    const document = setCoords(sample(), 'hotel-1', 'coordinates', '9.09238', '-83.67693');
    const coords = document.blocks.find((block) => block.id === 'hotel-1')!.content['coordinates'] as {
      latitude: string;
      origin: string;
    };
    assert.equal(coords.latitude, '9.09238');
    assert.equal(coords.origin, 'edited');
    const broken = setCoords(sample(), 'hotel-1', 'coordinates', '95.12345', '-85.12345');
    assert.ok(validateDocument(broken).length > 0);
    assert.equal(blockIssueIds(broken).has('hotel-1'), true);
    const short = setCoords(sample(), 'hotel-1', 'coordinates', '9.928', '-83.67');
    assert.equal(validateDocument(short).length, 0);
    const precise = setCoords(sample(), 'hotel-1', 'coordinates', '9.928123456', '-83.6769312');
    assert.equal(validateDocument(precise).length, 0);
    const partial = setCoords(sample(), 'hotel-1', 'coordinates', '10.12345', '');
    assert.match(validateDocument(partial).join(' '), /juntas/);
    const linked = setText(sample(), 'hotel-1', 'link', 'javascript:alert(1)');
    assert.match(validateDocument(linked).join(' '), /http/);
    const ok = setText(sample(), 'hotel-1', 'link', 'https://example.com/playa');
    assert.equal(validateDocument(ok).length, 0);
  });

  it('añade, oculta, elimina y reordena sin perder el id de origen', () => {
    const added = addBlock(sample(), 'point_of_interest');
    assert.equal(added.document.blocks.at(-1)?.manual, true);
    assert.equal(added.document.blocks.at(-1)?.type, 'point_of_interest');
    const hidden = setVisible(sample(), 'hotel-1', false);
    assert.equal(hidden.blocks.find((block) => block.id === 'hotel-1')?.visible, false);
    assert.equal(hidden.blocks.find((block) => block.id === 'hotel-1')?.source_detail_id, 'detail-hotel');
    const removed = markRemoved(sample(), 'note-hidden');
    assert.equal(removed.blocks.find((block) => block.id === 'note-hidden')?.removed, true);
    const reordered = reorderVisible(sample(), 0, 1);
    assert.equal(reordered.blocks[0].id, 'day-1');
    assert.equal(reordered.blocks.find((block) => block.id === 'hotel-1')?.source_detail_id, 'detail-hotel');
    const listed = reorderListed(sample(), ['cover-1', 'hotel-1', 'act-included', 'note-hidden'], 0, 1);
    assert.deepEqual(
      listed.blocks.map((block) => block.id),
      ['hotel-1', 'day-1', 'day-2', 'cover-1', 'act-included', 'note-hidden'],
    );
  });

  it('mueve un servicio entre días sin duplicar la reserva', () => {
    const moved = moveDayEntry(sample(), 'day-1', 0, 'day-2', 0);
    const first = moved.blocks.find((block) => block.id === 'day-1')!.content['entries'] as { block_id: string }[];
    const second = moved.blocks.find((block) => block.id === 'day-2')!.content['entries'] as { block_id: string }[];
    assert.deepEqual(first.map((entry) => entry.block_id), ['act-included']);
    assert.deepEqual(second.map((entry) => entry.block_id), ['hotel-1']);
    const hotels = moved.blocks.filter((block) => block.id === 'hotel-1');
    assert.equal(hotels.length, 1);
  });

  it('guarda el contrato de C2 sin baselines ni datos internos', () => {
    const edited = setText(sample(), 'hotel-1', 'public_name', 'Nom édité');
    const payload = toDraftWrite(edited, 3);
    assert.equal(payload.lock_version, 3);
    const raw = JSON.stringify(payload);
    assert.equal(raw.includes('generated_value'), false);
    assert.equal(raw.includes('"origin"'), false);
    assert.equal(raw.includes('source_detail_id'), false);
    assert.equal(raw.includes('content_fr_missing'), false);
    assert.equal(raw.includes('total_price'), false);
    assert.equal(raw.includes('warnings'), false);
    const hotel = payload.blocks.find((block) => block.id === 'hotel-1')!;
    assert.equal(hotel.content['public_name'], 'Nom édité');
    assert.equal((hotel.content['coordinates'] as { latitude: string }).latitude, '10.12345');
    const day = payload.blocks.find((block) => block.id === 'day-1')!;
    assert.deepEqual(day.content['entries'], [
      { block_id: 'hotel-1', role: 'stay' },
      { block_id: 'act-included', role: 'included' },
    ]);
    assert.equal('generated_entries' in (day.content as object), false);
  });

  it('conserva el borrador local ante un conflicto y advierte si hay cambios', () => {
    const loaded = loadEditor(view(sample()));
    assert.equal(loaded.dirty, false);
    assert.equal(shouldWarnOnLeave(loaded), false);
    const dirty = withDocument(loaded, setText(loaded.document, 'cover-1', 'title', 'Autre titre'));
    assert.equal(dirty.dirty, true);
    assert.equal(shouldWarnOnLeave(dirty), true);
    const conflict = keepLocalAfterConflict(dirty);
    assert.equal(conflict.conflict, true);
    assert.equal(conflict.document.blocks[0].content['title'] &&
      (conflict.document.blocks[0].content['title'] as { value: string }).value, 'Autre titre');
    assert.equal(conflict.lockVersion, 3);
  });

  it('la vista previa oculta bloques y datos internos y prioriza el francés', () => {
    const removed = markRemoved(setVisible(sample(), 'hotel-1', false), 'note-hidden');
    const preview = previewOf(removed);
    const ids = [
      preview.cover?.id,
      ...preview.days.flatMap((day) => day.entries.map((entry) => entry.block.id)),
      ...preview.rest.map((block) => block.id),
    ];
    assert.equal(ids.includes('hotel-1'), false);
    assert.equal(ids.includes('note-hidden'), false);
    const included = preview.days[0].entries.find((entry) => entry.block.id === 'act-included');
    assert.equal(included?.role, 'included');
    const text = previewText(sample());
    assert.match(text, /Texte français/);
    assert.equal(text.includes('Texto español'), false);
    assert.equal(text.includes('content_fr_missing'), false);
    assert.equal(text.includes('total_price'), false);
    assert.equal(text.includes('Ne pas montrer'), false);
    const placed = attachBlockToDay(sample(), 'day-2', 'hotel-1');
    const again = previewOf(placed);
    const hotelDays = again.days.filter((day) =>
      day.entries.some((entry) => entry.block.id === 'hotel-1'),
    );
    assert.equal(hotelDays.length, 1);
    assert.equal(hotelDays[0].block.id, 'day-2');
  });

  it('omite el id temporal y no envía la referencia de origen', () => {
    const added = addBlock(sample(), 'point_of_interest');
    const named = setText(added.document, added.id, 'name', 'Playa Ventanas');
    const described = setText(named, added.id, 'description_fr', 'Plage au sud.');
    const tipped = setText(described, added.id, 'visit_tips', 'Marée basse.');
    const located = setCoords(tipped, added.id, 'coordinates', '9.09238', '-83.67693');
    const payload = toDraftWrite(located, 3);
    const poi = payload.blocks.find((block) => block.type === 'point_of_interest')!;
    assert.equal('id' in poi, false);
    assert.equal(poi.content['name'], 'Playa Ventanas');
    assert.equal(poi.content['description_fr'], 'Plage au sud.');
    assert.equal(poi.content['visit_tips'], 'Marée basse.');
    assert.deepEqual(poi.content['coordinates'], { latitude: '9.09238', longitude: '-83.67693' });
    const hotel = located.blocks.find((block) => block.id === 'hotel-1')!;
    assert.equal(hotel.source_detail_id, 'detail-hotel');
    assert.equal(JSON.stringify(payload).includes('detail-hotel'), false);
  });

  it('conserva el texto local si el guardado no llega al servidor', () => {
    const loaded = loadEditor(view(sample()));
    const dirty = withDocument(loaded, setText(loaded.document, 'cover-1', 'title', 'Titre local'));
    const kept = keepLocalAfterNetworkError(dirty);
    assert.equal((kept.document.blocks[0].content['title'] as { value: string }).value, 'Titre local');
    assert.equal(kept.dirty, true);
    assert.equal(kept.lockVersion, 3);
  });

  it('traduce el estado de la fuente y deja los warnings fuera de la vista previa', () => {
    assert.equal(sourceStatusLabel('unchanged'), 'Ficha AA sin cambios');
    assert.equal(sourceStatusLabel('changed'), 'Ficha AA con cambios');
    assert.equal(sourceStatusLabel('unavailable'), 'Ficha AA no verificada');
    assert.match(warningText('coordinates_missing', 'x'), /coordenadas/i);
    assert.equal(previewText(sample()).includes('content_fr_missing'), false);
    assert.equal(previewText(sample()).includes('interno'), false);
  });

  it('distingue borrador, publicación y la vista pública en francés', () => {
    const absent = {
      revision_number: null,
      published_at: null,
      link_state: 'absent' as const,
      draft_matches_current: false,
    };
    assert.match(publicationLabel(true, absent), /sin guardar/);
    assert.match(publicationLabel(false, absent), /aún no publicado/);
    assert.match(publicationLabel(false, {
      ...absent,
      revision_number: 2,
      draft_matches_current: true,
    }), /vigente/);
    assert.match(publicationLabel(false, {
      ...absent,
      revision_number: 2,
      draft_matches_current: false,
    }), /sigue viendo la revisión 2/);
    const document = documentFromPublic({
      locale: 'fr',
      cover: { title: 'Voyage', subtitle: null },
      general: null,
      days: [{
        on_date: '2026-03-20',
        title: 'Jour 1',
        notes: null,
        entries: [{
          type: 'hotel',
          role: 'included',
          title: 'Hôtel Vu',
          schedule: null,
          description_fr: 'Texte français',
          short_description_fr: null,
          recommendation_fr: null,
          selling_points_fr: [],
          highlights_fr: [],
          address: null,
          phone: '2222-0000',
          locality: null,
          check_in: null,
          check_out: null,
          dates: [],
          departure_time: null,
          return_time: null,
          pickup_text: null,
          dropoff_text: null,
          origin_label: null,
          destination_label: null,
          latitude: null,
          longitude: null,
          origin_latitude: null,
          origin_longitude: null,
          destination_latitude: null,
          destination_longitude: null,
          reservation_number: 'RES-9',
          link: null,
          notes: null,
          heading: null,
          body: null,
          visit_tips: null,
          rooms: [],
        }],
      }],
      rest: [],
    });
    const preview = previewOf(document);
    assert.equal(preview.days[0].entries[0].role, 'included');
    const text = previewText(document);
    assert.match(text, /Texte français/);
    assert.match(text, /Hôtel Vu/);
    assert.equal(text.includes('generated_value'), false);
    assert.equal(text.includes('content_fr_missing'), false);
  });
});

describe('secciones editoriales', () => {
  it('coloca los textos antes del itinerario y marca el cuerpo vacío', () => {
    const document = sample();
    const numbers = editorial('numbers', 'practical', 'Numéros importants', null);
    const itinerary = editorial('itinerary', 'free_text', 'Votre itinéraire', null);
    const conditions = editorial('conditions', 'conditions', 'Conditions et recommandations', null);
    document.blocks.splice(1, 0, numbers, itinerary);
    document.blocks.push(conditions);
    const preview = previewOf(document);
    assert.deepEqual(preview.lead.map((block) => block.id), ['numbers', 'itinerary']);
    assert.equal(preview.rest.at(-1)?.id, 'conditions');
    assert.equal(sectionPending(numbers), true);
    assert.equal(sectionPending(itinerary), false);
    const pratiques = editorial('pratiques', 'practical', 'Informations pratiques', null);
    const numbersChild = {
      ...editorial('numbers-child', 'practical', 'NUMÉROS IMPORTANTS', 'Ambassade'),
      parent_id: 'pratiques',
    };
    assert.equal(sectionPending(pratiques, [pratiques, numbersChild]), false);
    assert.equal(sectionPending(numbersChild, [pratiques, numbersChild]), false);
    const organisation = {
      ...editorial('organisation', 'free_text', 'Organisation du voyage', null),
      section_kind: 'itinerary_summary' as const,
    };
    assert.equal(sectionPending(organisation), false);
    assert.match(previewText(document), /Numéros importants/);
    assert.equal(previewText(document).includes('9000'), false);
  });

  it('muestra las subsecciones de pratique aunque el padre no tenga texto', () => {
    const parent = editorial('pratiques', 'practical', 'Informations pratiques', null);
    const child = {
      ...editorial('numeros', 'free_text', 'NUMÉROS IMPORTANTS', 'Le 911'),
      parent_id: parent.id,
    };
    const draft = practicalSections([parent, child]);
    assert.deepEqual(draft.sections.map((block) => block.id), ['numeros']);
    assert.equal(draft.body, '');

    const published = documentFromPublic({
      locale: 'fr',
      cover: null,
      general: null,
      days: [],
      preamble: [
        publicEntry(parent),
        { ...publicEntry(child), section_title: 'Informations pratiques' },
      ],
      rest: [],
    });
    const view = practicalSections([...previewOf(published).lead, ...previewOf(published).rest]);
    assert.equal(view.sections.length, 1);
    assert.equal(textOf(view.sections[0], 'heading'), 'NUMÉROS IMPORTANTS');
    assert.equal(textOf(view.sections[0], 'body'), 'Le 911');
  });
});

describe('organisation du voyage', () => {
  it('proyecta los días sin copiar comidas, regiones ni servicios ocultos', () => {
    const document = organisationDocument();
    const rows = organisationRows(document);
    assert.ok(rows);
    assert.deepEqual(rows.map((row) => row.dateLabel), [
      '20 mars 2026',
      '21 mars 2026',
      '22 mars 2026',
      '23 mars 2026',
      '24 mars 2026',
    ]);
    assert.equal(formatDateFr('2026-03-20'), '20 mars 2026');
    assert.equal(rows[0].region, 'Aéroport - San Jose');
    assert.equal(rows[1].region, '');
    assert.equal(rows.at(-1)?.region, 'Alajuela - Aeroport');
    assert.deepEqual(rows[0].lodging, ['Hôtel Arco']);
    assert.deepEqual(rows[1].lodging, ['Hôtel Arco']);
    assert.deepEqual(rows[2].lodging, ['Hôtel Arco']);
    assert.deepEqual(rows[3].lodging, []);
    assert.deepEqual(rows[0].included, [
      'Thermal',
      'Ponts',
      'Transfert hôtel',
      'Navette',
      'Voiture · Du 20 mars 2026 au 22 mars 2026',
    ]);
    assert.deepEqual(rows[1].included, []);
    assert.deepEqual(rows[2].included, []);
    assert.deepEqual(rows[3].included, ['Ponts']);
    assert.deepEqual(rows[4].lodging, []);
    assert.deepEqual(rows[4].included, []);
    assert.equal(rows.some((row) => row.lodging.includes('Hôtel Secret')), false);
    assert.equal(rows.some((row) => row.included.includes('Ancien tour')), false);
    assert.equal(rows.some((row) => row.included.includes('Cascade')), false);
    const car = document.blocks.find((block) => block.id === 'car');
    assert.ok(car);
    assert.equal(hideFromDayBreakdown(car, 3), true);
    assert.equal(JSON.stringify(rows).includes('Petit-déjeuner'), false);
    assert.equal(JSON.stringify(rows).includes('Guanacaste'), false);
    const preview = previewOf(document);
    assert.equal(preview.rest.at(-1)?.section_kind, 'itinerary_summary');
    assert.equal(preview.lead.some((block) => block.section_kind === 'itinerary_summary'), false);
  });

  it('oculta la tabla con la sección y conserva el snapshot', () => {
    const document = organisationDocument();
    const published = structuredClone(document);
    const hotel = document.blocks.find((block) => block.id === 'hotel');
    assert.ok(hotel);
    hotel.content['public_name'] = text('Hôtel du lac');
    const day = document.blocks.find((block) => block.id === 'day-a');
    assert.ok(day);
    day.content['title'] = text('Arenal');
    assert.equal(organisationRows(document)?.[0].lodging[0], 'Hôtel du lac');
    assert.equal(organisationRows(document)?.[0].region, 'Aéroport - San Jose');
    assert.equal(organisationRows(published)?.[0].lodging[0], 'Hôtel Arco');
    const hidden = structuredClone(published);
    const marker = hidden.blocks.find((block) => block.id === 'marker');
    assert.ok(marker);
    marker.visible = false;
    assert.equal(organisationRows(hidden), null);
    assert.equal(organisationRows(sample()), null);
  });

  it('repite la misma proyección al reconstruir la página pública', () => {
    const document = organisationDocument();
    const rows = organisationRows(document);
    const rebuilt = documentFromPublic(publicView(document));
    assert.equal(
      rebuilt.blocks.some((block) => block.section_kind === 'itinerary_summary'),
      true,
    );
    assert.deepEqual(organisationRows(rebuilt), rows);
  });
});

function organisationDocument(): CarnetDocument {
  const hotel = service('hotel', 'hotel', 'Hôtel Arco', {
    locality: text('Guanacaste'),
    check_in: text('2026-03-20'),
    check_out: text('2026-03-23'),
    notes: text('Petit-déjeuner inclus'),
  });
  const secret = service('secret', 'hotel', 'Hôtel Secret', {
    check_in: text('2026-03-20'),
    check_out: text('2026-03-23'),
  });
  secret.visible = false;
  const removed = service('old', 'activity', 'Ancien tour');
  removed.removed = true;
  return {
    locale: 'fr',
    schema_version: 1,
    blocks: [
      day('day-c', '2026-03-22', null, [
        ['hotel', 'stay'],
        ['old', 'activity'],
        ['car', 'transport'],
      ]),
      day('day-b', '2026-03-21', null, [['hotel', 'stay'], ['car', 'transport']]),
      day('day-e', '2026-03-24', null, []),
      day('day-d', '2026-03-23', null, [
        ['hotel', 'stay'],
        ['visit', 'activity'],
      ]),
      day('day-a', '2026-03-20', 'Tortuguero', [
        ['hotel', 'stay'],
        ['thermal', 'included'],
        ['visit', 'activity'],
        ['transfer', 'included'],
        ['transfer', 'transport'],
        ['shuttle', 'transport'],
        ['car', 'transport'],
        ['poi', 'activity'],
        ['secret', 'stay'],
      ]),
      marker(),
      hotel,
      secret,
      service('thermal', 'activity', 'Thermal'),
      service('visit', 'activity', 'Ponts'),
      service('transfer', 'transport', 'Transfert hôtel'),
      service('shuttle', 'transport', 'Navette'),
      service('car', 'transport', 'Voiture', {
        service_type: text('Vehículo de alquiler'),
        dates: {
          value: ['2026-03-20', '2026-03-21', '2026-03-22'],
          origin: 'generated',
          generated_value: ['2026-03-20', '2026-03-21', '2026-03-22'],
        },
      }),
      service('poi', 'point_of_interest', 'Cascade'),
      removed,
    ],
  };
}

function publicView(document: CarnetDocument): PublicCarnet {
  const preview = previewOf(document);
  return {
    locale: 'fr',
    cover: null,
    general: null,
    preamble: preview.lead.map(publicEntry),
    days: preview.days.map((dayBlock) => ({
      on_date: textOf(dayBlock.block, 'on_date'),
      title: textOf(dayBlock.block, 'title') || null,
      notes: textOf(dayBlock.block, 'notes') || null,
      entries: dayBlock.entries.map((entry) => publicEntry(entry.block, entry.role)),
    })),
    rest: preview.rest.map(publicEntry),
  };
}

function publicEntry(block: CarnetBlock, role: PublicEntry['role'] = null): PublicEntry {
  const value = (field: string) => textOf(block, field) || null;
  return {
    type: block.type,
    role,
    title: value('public_name') || value('title') || value('name') || value('heading'),
    schedule: value('schedule'),
    description_fr: value('description_fr'),
    short_description_fr: null,
    recommendation_fr: null,
    selling_points_fr: [],
    highlights_fr: [],
    address: null,
    phone: null,
    locality: value('locality'),
    check_in: value('check_in'),
    check_out: value('check_out'),
    dates: dateList(block),
    departure_time: null,
    return_time: null,
    pickup_text: null,
    dropoff_text: null,
    origin_label: null,
    destination_label: null,
    latitude: null,
    longitude: null,
    origin_latitude: null,
    origin_longitude: null,
    destination_latitude: null,
    destination_longitude: null,
    reservation_number: null,
    link: null,
    notes: value('notes'),
    heading: value('heading'),
    body: value('body'),
    visit_tips: null,
    rooms: [],
    section_kind: block.section_kind ?? null,
  };
}

function dateList(block: CarnetBlock): string[] {
  const raw = block.content['dates'];
  if (raw && typeof raw === 'object' && Array.isArray((raw as { value?: unknown }).value)) {
    return (raw as { value: string[] }).value;
  }
  return [];
}

function textOf(block: CarnetBlock, field: string): string {
  const tracked = block.content[field] as { value?: string | null } | undefined;
  return tracked?.value ?? '';
}

function marker(): CarnetBlock {
  return {
    ...service('marker', 'free_text', 'Organisation du voyage'),
    section_kind: 'itinerary_summary',
    content: {
      heading: text('Organisation du voyage'),
      body: text(null),
    },
  };
}

function day(
  id: string,
  onDate: string,
  title: string | null,
  entries: Array<[string, 'stay' | 'activity' | 'transport' | 'included']>,
): CarnetBlock {
  return {
    ...service(id, 'day', title),
    content: {
      on_date: text(onDate),
      title: text(title),
      notes: text(null),
      entries: entries.map(([blockId, role]) => ({ block_id: blockId, role })),
      generated_entries: [],
      entries_origin: 'generated',
    },
  };
}

function service(
  id: string,
  type: BlockType,
  name: string | null,
  extra: Record<string, unknown> = {},
): CarnetBlock {
  const named = type === 'point_of_interest'
    ? { name: text(name) }
    : type === 'day' || type === 'free_text'
      ? { title: text(name), heading: text(name) }
      : { public_name: text(name) };
  return {
    id,
    type,
    position: 0,
    visible: true,
    removed: false,
    manual: false,
    source_detail_id: null,
    product_kind: null,
    product_id: null,
    content: { ...named, ...extra },
  };
}

function editorial(
  id: string,
  type: 'practical' | 'free_text' | 'conditions',
  heading: string,
  body: string | null,
) {
  return {
    id,
    type,
    position: 0,
    visible: true,
    removed: false,
    manual: false,
    source_detail_id: null,
    product_kind: null,
    product_id: null,
    content: { heading: text(heading), body: text(body) },
  };
}

describe('página de imagen', () => {
  it('respeta el orden, el reemplazo del borrador y la copia pública', () => {
    const document = sample();
    const plate = {
      id: 'plate',
      type: 'full_page_image' as const,
      position: 0,
      visible: true,
      removed: false,
      manual: false,
      source_detail_id: null,
      product_kind: null,
      product_id: null,
      section_kind: 'full_page_image' as const,
      content: { asset_id: 'asset-cover', label: 'Couverture' },
    };
    const middle = {
      ...plate,
      id: 'middle',
      content: { asset_id: 'asset-middle', label: 'Séparation' },
    };
    document.blocks.unshift(plate);
    document.blocks.splice(2, 0, middle);
    const preview = previewOf(document);
    assert.deepEqual(preview.front, []);
    assert.equal(preview.lead.some((block) => block.id === 'middle'), false);
    assert.equal(preview.rest.some((block) => block.id === 'middle'), false);
    assert.equal(sectionPending(plate), false);
    assert.equal(sectionPending({ ...plate, content: { asset_id: null, label: 'Couverture' } }), true);

    const replaced = setPageAsset(document, 'plate', 'asset-carnet');
    assert.equal(pageAssetId(replaced.blocks[0]), 'asset-carnet');
    assert.equal(pageAssetId(document.blocks[0]), 'asset-cover');
    const written = toDraftWrite(replaced, 1);
    const saved = written.blocks.find((block) => block.id === 'plate');
    assert.deepEqual(saved?.content, { asset_id: 'asset-carnet' });

    const published = documentFromPublic({
      locale: 'fr',
      cover: null,
      general: null,
      front: [{
        type: 'full_page_image',
        role: null,
        title: null,
        schedule: null,
        description_fr: null,
        short_description_fr: null,
        recommendation_fr: null,
        selling_points_fr: [],
        highlights_fr: [],
        address: null,
        phone: null,
        locality: null,
        check_in: null,
        check_out: null,
        dates: [],
        departure_time: null,
        return_time: null,
        pickup_text: null,
        dropoff_text: null,
        origin_label: null,
        destination_label: null,
        latitude: null,
        longitude: null,
        origin_latitude: null,
        origin_longitude: null,
        destination_latitude: null,
        destination_longitude: null,
        reservation_number: null,
        link: null,
        notes: null,
        heading: null,
        body: null,
        visit_tips: null,
        rooms: [],
        asset_id: 'asset-cover',
      }],
      preamble: [],
      days: [],
      rest: [],
    });
    assert.equal(published.blocks[0].type, 'full_page_image');
    assert.equal(pageAssetId(published.blocks[0]), 'asset-cover');
    const publishedPreview = previewOf(published);
    assert.deepEqual(publishedPreview.front, []);
    assert.equal(publishedPreview.lead.some((block) => block.type === 'full_page_image'), false);
    assert.equal(publishedPreview.rest.some((block) => block.type === 'full_page_image'), false);
  });

  it('reconstruye Les trajets y omite los excluidos', () => {
    const document = sample();
    document.blocks.push(
      {
        id: 'routes',
        type: 'free_text',
        position: 20,
        visible: true,
        removed: false,
        manual: false,
        source_detail_id: null,
        product_kind: null,
        product_id: null,
        section_kind: 'route_collection',
        content: { heading: text('Les trajets'), body: text(null) },
      },
      {
        id: 'road',
        type: 'itinerary_route',
        position: 21,
        visible: true,
        removed: false,
        manual: false,
        source_detail_id: null,
        product_kind: null,
        product_id: null,
        parent_id: 'routes',
        content: {
          catalog_route_id: '11111111-1111-1111-1111-111111111111',
          mode: 'zone_to_zone',
          tone: 'zone',
          included: true,
          origin_zone: text('Guanacaste'),
          destination_zone: text('Puntarenas'),
          origin_place: text('Tour del Tenorio'),
          destination_place: text('Selva Color'),
          origin_lodging: text('Arco'),
          destination_lodging: text('Ponts'),
          distance_km: text('120.5'),
          duration_minutes: { value: 90, origin: 'generated', generated_value: 90 },
          instructions: text('Continuer tout droit.'),
        },
      },
      {
        id: 'hidden-road',
        type: 'itinerary_route',
        position: 22,
        visible: true,
        removed: false,
        manual: false,
        source_detail_id: null,
        product_kind: null,
        product_id: null,
        parent_id: 'routes',
        content: {
          catalog_route_id: '22222222-2222-2222-2222-222222222222',
          mode: 'zone_to_zone',
          tone: 'zone',
          included: false,
          origin_zone: text('Oculta'),
          destination_zone: text('Oculta'),
          origin_place: text(null),
          destination_place: text(null),
          distance_km: text('1'),
          duration_minutes: { value: 10, origin: 'generated', generated_value: 10 },
          instructions: text(null),
        },
      },
    );
    const lines = itineraryRoutes(document, 'routes');
    assert.equal(lines.length, 1);
    assert.equal(lines[0].distanceLabel, '120,5 km');
    assert.equal(lines[0].durationLabel, '1H30');
    assert.equal(
      zoneRouteTitle(lines[0]),
      'Guanacaste - Puntarenas · 120,5 km · Arco - Ponts',
    );
    assert.equal(
      zoneActivityTitle(lines[0]),
      'Pour aller de Tour del Tenorio au Selva Color',
    );
    assert.equal(
      establishmentRouteTitle({
        tone: 'excursion',
        originZone: 'Río Celeste',
        destinationZone: 'Carara',
        originPlace: 'Finca la Amistad',
        destinationPlace: 'Selva Color',
        originLodging: 'Finca* la Amistad!',
        destinationLodging: 'Selva Color',
        distanceLabel: '172 km',
        durationLabel: '',
        instructions: 'Prendre la route.',
        activity: false,
      }),
      'Río Celeste - Carara 172 km Finca la Amistad - Selva Color',
    );
    assert.equal(
      establishmentRouteTitle({
        tone: 'excursion',
        originZone: 'Arenal',
        destinationZone: 'Arenal',
        originPlace: 'Hotel Arco',
        destinationPlace: 'Interbus',
        originLodging: 'Hotel Arco',
        destinationLodging: '',
        distanceLabel: '12 km',
        durationLabel: '',
        instructions: 'Prendre la sortie.',
        activity: false,
        originKind: 'hotel',
        destinationKind: 'vehicle',
      }),
      'Arenal 12 km Hotel Arco - Interbus',
    );
    assert.equal(
      establishmentRouteTitle({
        tone: 'excursion',
        originZone: 'Arenal',
        destinationZone: 'La Fortuna',
        originPlace: 'Hotel Arco',
        destinationPlace: 'Sucursal San José',
        originLodging: '',
        destinationLodging: '',
        distanceLabel: '8 km',
        durationLabel: '',
        instructions: '',
        activity: false,
        originKind: 'hotel',
        destinationKind: 'provider_branch',
      }),
      'Arenal - La Fortuna 8 km. Hotel Arco - Sucursal San José',
    );
    assert.equal(
      excursionRouteTitle({
        ...lines[0],
        tone: 'excursion',
        originPlace: 'Playa',
        destinationPlace: 'Spa',
        durationLabel: '45 min',
      }),
      'Pour aller de Playa au Spa (45 min)',
    );
    assert.equal(formatDuration(45), '45 min');
    assert.equal(formatDuration(120), '2H00');
    const preview = previewOf(document);
    assert.equal(preview.lead.some((block) => block.type === 'itinerary_route'), false);
    assert.equal(preview.rest.some((block) => block.id === 'routes'), true);
    const written = toDraftWrite(document, 1);
    const saved = written.blocks.find((block) => block.id === 'road');
    assert.equal(saved?.parent_id, 'routes');
    assert.equal(saved?.content.duration_minutes, 90);
    const published = documentFromPublic({
      locale: 'fr',
      cover: null,
      general: null,
      front: [],
      preamble: [],
      days: [],
      rest: [{
        type: 'free_text',
        role: null,
        title: null,
        schedule: null,
        description_fr: null,
        short_description_fr: null,
        recommendation_fr: null,
        selling_points_fr: [],
        highlights_fr: [],
        address: null,
        phone: null,
        locality: null,
        check_in: null,
        check_out: null,
        dates: [],
        departure_time: null,
        return_time: null,
        pickup_text: null,
        dropoff_text: null,
        origin_label: null,
        destination_label: null,
        latitude: null,
        longitude: null,
        origin_latitude: null,
        origin_longitude: null,
        destination_latitude: null,
        destination_longitude: null,
        reservation_number: null,
        link: null,
        notes: null,
        heading: 'Les trajets',
        body: null,
        visit_tips: null,
        rooms: [],
        section_kind: 'route_collection',
        routes: [{
          mode: 'zone_to_zone',
          tone: 'zone',
          origin_zone: 'Guanacaste',
          destination_zone: 'Puntarenas',
          origin_place: 'Arco',
          destination_place: 'Ponts',
          distance_km: '120.5',
          duration_minutes: 90,
          distance_label: '120,5 km',
          duration_label: '1H30',
          instructions: 'Continuer tout droit.',
        }],
      }],
    });
    const rebuilt = itineraryRoutes(published);
    assert.equal(rebuilt.length, 1);
    assert.equal(rebuilt[0].originZone, 'Guanacaste');
    assert.equal(rebuilt[0].durationLabel, '1H30');
  });

  it('reconstruye actividades y restaurantes sin datos comerciales', () => {
    const published = documentFromPublic({
      locale: 'fr',
      cover: null,
      general: null,
      front: [],
      preamble: [],
      days: [],
      rest: [
        {
          type: 'free_text',
          role: null,
          title: null,
          schedule: null,
          description_fr: null,
          short_description_fr: null,
          recommendation_fr: null,
          selling_points_fr: [],
          highlights_fr: [],
          address: null,
          phone: null,
          locality: null,
          check_in: null,
          check_out: null,
          dates: [],
          departure_time: null,
          return_time: null,
          pickup_text: null,
          dropoff_text: null,
          origin_label: null,
          destination_label: null,
          latitude: null,
          longitude: null,
          origin_latitude: null,
          origin_longitude: null,
          destination_latitude: null,
          destination_longitude: null,
          reservation_number: null,
          link: null,
          notes: null,
          heading: 'Activités dans la région',
          body: 'Autour de votre hôtel.',
          visit_tips: null,
          rooms: [],
          section_kind: 'regional_recommendations',
          recommendation_section: 'activities',
          recommendations: [{
            category: 'activity',
            zone_name: 'Guanacaste',
            name: 'Canopy',
            activity_type: 'Visite',
            opening_hours: '8 h',
            phone: '+50622223333',
            latitude: '10.12345',
            longitude: '-85.12345',
            url: 'https://example.com/canopy',
            duration_text: '2 heures',
            difficulty_text: 'Facile',
            description: 'Sentier court.',
            tone: 'red',
          }],
        },
        {
          type: 'free_text',
          role: null,
          title: null,
          schedule: null,
          description_fr: null,
          short_description_fr: null,
          recommendation_fr: null,
          selling_points_fr: [],
          highlights_fr: [],
          address: null,
          phone: null,
          locality: null,
          check_in: null,
          check_out: null,
          dates: [],
          departure_time: null,
          return_time: null,
          pickup_text: null,
          dropoff_text: null,
          origin_label: null,
          destination_label: null,
          latitude: null,
          longitude: null,
          origin_latitude: null,
          origin_longitude: null,
          destination_latitude: null,
          destination_longitude: null,
          reservation_number: null,
          link: null,
          notes: null,
          heading: 'Les restaurants conseillés',
          body: null,
          visit_tips: null,
          rooms: [],
          recommendation_section: 'restaurants',
          recommendations: [{
            category: 'restaurant',
            zone_name: 'Guanacaste',
            name: 'Soda',
            activity_type: null,
            opening_hours: '11 h',
            phone: '+50688887777',
            latitude: null,
            longitude: null,
            url: 'https://example.com/soda',
            duration_text: null,
            difficulty_text: null,
            description: null,
            tone: 'black',
          }],
        },
      ],
    });
    const activities = recommendationLines(
      published,
      published.blocks.find((block) => block.section_kind === 'regional_recommendations')?.id,
    );
    const restaurants = recommendationLines(
      published,
      published.blocks.find((block) => block.template_section_id === '642f2b2a-7f1f-513d-8b10-30ec17e370f2')?.id,
    );
    assert.equal(activities.length, 1);
    assert.equal(activities[0].tone, 'red');
    assert.equal(activities[0].durationText, '2 heures');
    assert.equal(restaurants.length, 1);
    assert.equal(restaurants[0].name, 'Soda');
    assert.equal(restaurants[0].durationText, '');
    assert.equal(previewOf(published).rest.some((block) => block.type === 'regional_recommendation'), false);
  });
});

describe('aviso de alquiler', () => {
  it('arma el texto y conserva la edición del operador', () => {
    const block: CarnetBlock = {
      id: 'car-1',
      type: 'transport',
      position: 0,
      visible: true,
      removed: false,
      manual: false,
      source_detail_id: null,
      product_kind: 'vehicle',
      product_id: null,
      content: {
        public_name: text('Kona nombre de ficha AA'),
        header_name: text('Hyundai Kona 2WD (4x4) / extra'),
        service_type: text('Vehiculo de Alquiler'),
        reservation_number: text('1304120'),
        pickup_text: text("30/06/2025 à l'hôtel Aranjuez à 8H30"),
        dropoff_text: text('16/07/2026 à l\'hôtel Aranjuez à 16H00'),
        provider_label: text('Adobe rent a car / 2542-4848'),
        rental_notice: { value: null, origin: 'generated', generated_value: null },
      },
    };
    const notice = rentalNoticeText(block);
    assert.match(notice, /Hyundai Kona 2WD ou similaire \(1304120\)/);
    const pending = {
      ...block,
      content: {
        ...block.content,
        reservation_number: text(null),
      },
    };
    assert.match(
      rentalNoticeText(pending),
      /Hyundai Kona 2WD ou similaire \(\[numéro de réservation\]\)/,
    );
    assert.equal(notice.includes('nombre de ficha AA'), false);
    assert.equal(notice.includes('4x4'), false);
    assert.match(notice, /Adobe rent a car \*\*2542-4848\*\*/);
    assert.equal(
      notice,
      [
        'La voiture de location **Hyundai Kona 2WD ou similaire (1304120)**',
        '',
        "Rendez vous le **30/06/2025 à l'hôtel Aranjuez à 8H30**, retour le **16/07/2026 à l'hôtel Aranjuez à 16H00**",
        '',
        'Adobe rent a car **2542-4848**',
        '',
        "**L'assurance PLI + LDW est à régler lors de la prise du véhicule et le SPP est facultatif.**",
      ].join('\n'),
    );
    const document: CarnetDocument = {
      locale: 'fr',
      schema_version: 1,
      blocks: [block],
    };
    const saved = setRentalNotice(document, 'car-1', 'Texte revu');
    assert.equal(rentalNoticeText(saved.blocks[0]), 'Texte revu');
  });

  it('nombra el PDF con la ficha AA hasta la primera barra', () => {
    assert.equal(
      carnetPdfFilename('GRISVAL Aurélien / famille', 'illustrated'),
      'GRISVAL Aurélien - Carnet de Route Virtuel.pdf',
    );
    assert.equal(
      carnetPdfFilename('GRISVAL Aurélien / famille', 'simple'),
      'GRISVAL Aurélien - Carnet de Route à imprimer.pdf',
    );
  });
});
