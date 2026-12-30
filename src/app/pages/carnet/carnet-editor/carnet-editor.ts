import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, HostListener, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ConfirmationService, MenuItem, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { MenuModule } from 'primeng/menu';
import { SplitButtonModule } from 'primeng/splitbutton';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import {
  BlockType,
  CarnetBlock,
  CarnetView,
  CarnetWarning,
  PublicationView,
  RevisionItem,
} from '../../../core/models/carnet.model';
import { apiUrl } from '../../../core/config/api.config';
import { CarnetPdfStyle, CarnetService } from '../../../core/services/carnet.service';
import { TravelRouteService } from '../../../core/services/travel-route.service';
import { ProvidersService } from '../../../core/services/providers.service';
import { Provider } from '../../../core/models/providers.model';
import {
  PlaceKind,
  RouteOptionPlace,
  TravelRoute,
  TravelRouteOptions,
} from '../../../core/models/travel-route.model';
import { RegionalRecommendationService } from '../../../core/services/regional-recommendation.service';
import { RegionalRecommendation } from '../../../core/models/regional-recommendation.model';
import { applyRichMark } from '../../../core/utils/rich-text';
import {
  ADDABLE_TYPES,
  BLOCK_LABELS,
  carnetPdfFilename,
  tripTitleOf,
  rentalNoticeText,
  setRentalNotice,
  EditorState,
  addBlock,
  attachBlockToDay,
  blockById,
  blockIssueIds,
  blockTitle,
  airportTransferVehicleIds,
  blockWasEdited,
  hidesHotelAirportTransfer,
  coordsOf,
  dateOf,
  documentWarnings,
  entriesOf,
  flightsOf,
  intOf,
  isEditedField,
  isRentalTransport,
  keepLocalAfterConflict,
  keepLocalAfterNetworkError,
  listOf,
  loadEditor,
  organisationDays,
  markRemoved,
  publicationLabel,
  RESTAURANTS_SECTION_ID,
  moveDayEntry,
  pointsOf,
  reorderListed,
  roomsOf,
  setCoords,
  setRouteIncluded,
  setDate,
  setAges,
  setDates,
  setFlightDate,
  setFlightText,
  setInt,
  setPoints,
  setRoomText,
  pageAssetId,
  recommendationNeedsImage,
  rentalNeedsReservation,
  routeIncludesActivity,
  routeNeedsData,
  sectionPending,
  setOrganisation,
  setPageAsset,
  setText,
  setVisible,
  shouldWarnOnLeave,
  sourceStatusLabel,
  textOf,
  toDraftWrite,
  validateDocument,
  visibleBlocks,
  warningText,
  withDocument,
} from '../../../core/utils/carnet-document';
import { CarnetPreview } from '../carnet-preview/carnet-preview';
import { QuestionnaireForm } from '../questionnaire-form/questionnaire-form';
import { FullPageImage } from '../full-page-image/full-page-image';
import { CarnetSyncPanel } from '../carnet-sync/carnet-sync';
import { CarnetStructurePanel } from '../carnet-structure/carnet-structure';

interface RentalBranchChoice {
  id: string;
  name: string;
  zoneId: string | null;
  label: string;
}

interface RentalTrajetOffer {
  hotelId: string;
  hotelName: string;
  hotelZoneId: string | null;
  branches: RentalBranchChoice[];
  providerMatched: boolean;
}

@Component({
  selector: 'app-carnet-editor',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    DatePipe,
    NgTemplateOutlet,
    DragDropModule,
    ButtonModule,
    MenuModule,
    SplitButtonModule,
    ConfirmDialogModule,
    InputTextModule,
    TextareaModule,
    SelectModule,
    ToastModule,
    TagModule,
    CarnetPreview,
    CarnetSyncPanel,
    CarnetStructurePanel,
    FullPageImage,
    QuestionnaireForm,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './carnet-editor.html',
  styleUrl: './carnet-editor.scss',
})
export class CarnetEditor implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly carnets = inject(CarnetService);
  private readonly travelRoutes = inject(TravelRouteService);
  private readonly providersApi = inject(ProvidersService);
  private readonly recommendationsApi = inject(RegionalRecommendationService);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);

  readonly labels = BLOCK_LABELS;
  readonly restaurantsSectionId = RESTAURANTS_SECTION_ID;
  readonly addable = [
    ...ADDABLE_TYPES.map((type) => ({ label: BLOCK_LABELS[type], value: type })),
    { label: 'Trayecto entre zonas', value: 'zone_route' },
    { label: 'Trayecto entre hoteles', value: 'hotel_route' },
    { label: 'Trayecto entre hotel y actividad', value: 'activity_route' },
    { label: 'Trayecto entre hotel y vehículo', value: 'hotel_vehicle_route' },
    { label: 'Trayecto entre actividad y vehículo', value: 'activity_vehicle_route' },
  ];

  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly saving = signal(false);
  readonly regenerating = signal(false);
  readonly previewing = signal(false);
  readonly questionnaire = signal(false);
  readonly state = signal<EditorState | null>(null);
  readonly warnings = signal<CarnetWarning[]>([]);
  readonly sourceStatus = signal('unavailable');
  readonly examining = signal(false);
  readonly structuring = signal(false);
  readonly selectedId = signal<string | null>(null);
  readonly daysOpen = signal(false);
  readonly openDays = signal<ReadonlySet<string>>(new Set());
  readonly openRouteGroups = signal<ReadonlySet<string>>(new Set());
  readonly routeOptions = signal<TravelRouteOptions | null>(null);
  readonly savedCatalogRoutes = signal<ReadonlySet<string>>(new Set());
  readonly addChoice = signal<string | null>(null);
  readonly structureQuery = signal('');
  readonly structureOpen = signal(true);
  readonly onlyPending = signal(false);
  readonly issueIds = computed(() =>
    this.document() ? blockIssueIds(this.document()!) : new Set<string>(),
  );
  readonly catalogRoutes = signal<TravelRoute[]>([]);
  readonly providers = signal<Provider[]>([]);
  readonly rentalTrajet = signal<{ blockId: string; index: number } | null>(null);
  readonly rentalBranchId = signal<string | null>(null);
  readonly rentalMatch = signal<TravelRoute | null | undefined>(undefined);
  readonly rentalInstructions = signal('');
  readonly rentalDistance = signal('');
  readonly rentalLookup = signal(false);
  readonly rentalSaving = signal(false);
  private rentalLookupToken = 0;
  readonly catalogRecommendations = signal<RegionalRecommendation[]>([]);
  readonly updatedAt = signal('');
  readonly fileAaId = signal('');
  readonly status = signal('draft');
  readonly publication = signal<PublicationView | null>(null);
  readonly revisions = signal<RevisionItem[]>([]);
  readonly publicPath = signal<string | null>(null);
  readonly publishing = signal(false);
  readonly downloading = signal<string | null>(null);
  /** Cuando la cotización muestra el carnet en una pestaña, no se leen los parámetros de la ruta. */
  readonly embeddedQuotationId = input<string | null>(null);
  readonly embeddedCarnetId = input<string | null>(null);
  readonly leaveToFile = output<void>();

  quotationId = '';
  carnetId = '';

  readonly document = computed(() => this.state()?.document ?? null);
  private readonly listed = computed(() =>
    (this.document() ? visibleBlocks(this.document()!) : []).filter((block) => block.type !== 'day'),
  );
  readonly dirty = computed(() => this.state()?.dirty ?? false);
  readonly conflict = computed(() => this.state()?.conflict ?? false);
  readonly organisationBlock = computed(() =>
    this.listed().find((block) => block.section_kind === 'itinerary_summary') ?? null,
  );
  readonly sections = computed(() =>
    this.listed().filter(
      (block) =>
        block.type !== 'itinerary_route'
        && block.type !== 'regional_recommendation'
        && block.section_kind !== 'itinerary_summary',
    ),
  );
  readonly recommendations = computed(() =>
    this.listed().filter((block) => block.type === 'regional_recommendation'),
  );
  readonly tripRoutes = computed(() => {
    const document = this.document();
    const hidden = document ? airportTransferVehicleIds(document) : new Set<string>();
    return this.listed().filter(
      (block) =>
        block.type === 'itinerary_route'
        && !hidesHotelAirportTransfer(block.content, hidden),
    );
  });
  readonly days = computed(() =>
    (this.document() ? visibleBlocks(this.document()!) : []).filter((block) => block.type === 'day'),
  );
  readonly dayDropIds = computed(() => this.days().map((block) => `day-${block.id}`));
  readonly selected = computed(() =>
    this.document() ? blockById(this.document()!, this.selectedId()) : null,
  );
  readonly validation = computed(() =>
    this.document() ? validateDocument(this.document()!) : [],
  );
  readonly previewMenu = computed<MenuItem[]>(() => [
    {
      label: this.questionnaire() ? 'Cerrar cuestionario' : 'Cuestionario',
      icon: 'pi pi-list',
      command: () => this.questionnaire.update((open) => !open),
    },
  ]);
  readonly saveMenu = computed<MenuItem[]>(() => [
    {
      label: this.publishing() ? 'Publicando…' : 'Publicar',
      icon: this.publishing() ? 'pi pi-spin pi-spinner' : 'pi pi-send',
      disabled:
        !this.document()
        || this.dirty()
        || this.validation().length > 0
        || this.publishing(),
      command: () => this.askPublish(),
    },
  ]);
  readonly downloadMenu = computed<MenuItem[]>(() => {
    const busy = !this.document() || this.downloading() !== null;
    return [
      {
        label: 'PDF ilustrado',
        icon: 'pi pi-file-pdf',
        disabled: busy,
        command: () => this.downloadDraft('illustrated'),
      },
      {
        label: 'PDF simple',
        icon: 'pi pi-file',
        disabled: busy,
        command: () => this.downloadDraft('simple'),
      },
    ];
  });
  readonly imageWarnings = computed(() =>
    this.document() ? documentWarnings(this.document()!) : [],
  );
  readonly phaseLabel = computed(() => publicationLabel(this.dirty(), this.publication()));

  ngOnInit(): void {
    this.quotationId = this.embeddedQuotationId()
      || this.route.snapshot.paramMap.get('quotationId')
      || '';
    this.carnetId = this.embeddedCarnetId()
      || this.route.snapshot.paramMap.get('carnetId')
      || '';
    this.reload();
    this.travelRoutes.list(true).subscribe({
      next: (res) => this.catalogRoutes.set(res.items),
      error: () => this.catalogRoutes.set([]),
    });
    this.travelRoutes.options().subscribe({
      next: (options) => this.routeOptions.set(options),
      error: () => this.routeOptions.set(null),
    });
    this.recommendationsApi.listAll({ active: true }).subscribe({
      next: (res) => this.catalogRecommendations.set(res.items),
      error: () => this.catalogRecommendations.set([]),
    });
    this.providersApi.getAll().subscribe({
      next: (res) => this.providers.set(res.items),
      error: () => this.providers.set([]),
    });
  }

  recommendationOptions(block: CarnetBlock) {
    const category = block.section_kind === 'regional_recommendations'
      ? 'activity'
      : block.template_section_id === RESTAURANTS_SECTION_ID
        ? 'restaurant'
        : null;
    if (!category) return [];
    return this.catalogRecommendations()
      .filter((item) => item.category === category && item.active)
      .map((item) => {
        const label = `${item.zone_name} · ${item.name}`;
        return {
          label,
          search: label.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase(),
          value: item.id,
        };
      });
  }

  canUsePurple(block: CarnetBlock): boolean {
    return block.content['category'] === 'activity' && block.content['identified'] === true;
  }

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    const current = this.state();
    if (current && shouldWarnOnLeave(current)) {
      event.preventDefault();
    }
  }

  requestLeave(): void {
    this.leaveToFile.emit();
  }

  canDeactivate(): boolean {
    const current = this.state();
    if (!current || !shouldWarnOnLeave(current)) return true;
    return window.confirm('Hay cambios sin guardar en el Carnet. ¿Salir de todas formas?');
  }

  reload(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.carnets.get(this.carnetId).subscribe({
      next: (view) => {
        this.applyServer(view);
        this.loading.set(false);
        this.loadSource();
      },
      error: () => {
        this.loading.set(false);
        this.loadError.set('No se pudo cargar el Carnet.');
      },
    });
  }

  askRegenerate(): void {
    const unsaved = this.dirty() ? ' Hay cambios sin guardar en este editor.' : '';
    this.confirmation.confirm({
      header: 'Regenerar Carnet',
      message:
        'Se vuelve a armar el borrador con la ficha actual. Las ediciones del borrador se pierden. La revisión publicada y el enlace no cambian.' +
        unsaved,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Regenerar',
      rejectLabel: 'Cancelar',
      accept: () => this.regenerate(),
    });
  }

  regenerate(): void {
    if (this.regenerating() || !this.carnetId) return;
    this.regenerating.set(true);
    this.carnets.regenerate(this.carnetId).subscribe({
      next: (view) => {
        this.regenerating.set(false);
        this.applyServer(view);
        this.messages.add({ severity: 'success', summary: 'Carnet regenerado' });
      },
      error: () => {
        this.regenerating.set(false);
        this.messages.add({
          severity: 'error',
          summary: 'No se pudo regenerar el Carnet.',
        });
      },
    });
  }

  save(): void {
    const current = this.state();
    if (!current || !current.dirty) return;
    this.saving.set(true);
    this.carnets.save(this.carnetId, toDraftWrite(current.document, current.lockVersion)).subscribe({
      next: (view) => {
        this.saving.set(false);
        this.applyServer(view);
        this.messages.add({ severity: 'success', summary: 'Carnet guardado' });
      },
      error: (err: { status?: number }) => {
        this.saving.set(false);
        if (err.status === 409) {
          this.state.set(keepLocalAfterConflict(current));
          this.messages.add({
            severity: 'warn',
            summary: 'Otro usuario modificó el Carnet',
            detail: 'Los cambios de esta pantalla se conservan.',
          });
          return;
        }
        this.messages.add({
          severity: 'error',
          summary: 'No se pudo guardar',
          detail: 'Los cambios locales siguen en el editor.',
        });
        this.state.set(keepLocalAfterNetworkError(current));
      },
    });
  }

  recoverServer(): void {
    this.carnets.get(this.carnetId).subscribe({
      next: (view) => {
        this.applyServer(view);
        this.messages.add({ severity: 'info', summary: 'Se cargó la versión del servidor' });
      },
      error: () => {
        this.messages.add({ severity: 'error', summary: 'No se pudo recuperar el Carnet' });
      },
    });
  }

  add(type: string | null): void {
    const current = this.document();
    if (!current || !type) return;
    if (
      type === 'zone_route'
      || type === 'hotel_route'
      || type === 'activity_route'
      || type === 'hotel_vehicle_route'
      || type === 'activity_vehicle_route'
    ) {
      this.addBlankRoute(type);
      this.addChoice.set(null);
      return;
    }
    const created = addBlock(current, type as BlockType);
    this.edit(created.document);
    this.selectedId.set(created.id);
    this.addChoice.set(null);
  }

  private addBlankRoute(
    kind: 'zone_route' | 'hotel_route' | 'activity_route' | 'hotel_vehicle_route' | 'activity_vehicle_route',
  ): void {
    const current = this.state();
    if (!current) return;
    const parent = current.document.blocks.find(
      (block) => !block.removed && block.section_kind === 'route_collection',
    );
    const text = (value: string | null) => ({
      value,
      origin: 'edited' as const,
      generated_value: null,
    });
    const place = kind !== 'zone_route';
    const id = `new-${crypto.randomUUID()}`;
    const block: CarnetBlock = {
      id,
      type: 'itinerary_route',
      position: current.document.blocks.length,
      visible: true,
      removed: false,
      manual: true,
      source_detail_id: null,
      product_kind: null,
      product_id: null,
      parent_id: parent?.id ?? null,
      content: {
        catalog_route_id: crypto.randomUUID(),
        mode: place ? 'place_to_place' : 'zone_to_zone',
        tone: place ? 'excursion' : 'zone',
        pair: kind === 'activity_route' || kind === 'activity_vehicle_route' ? 'activity' : 'lodging',
        origin_kind: kind === 'activity_vehicle_route'
          ? 'activity'
          : kind === 'zone_route'
            ? null
            : 'hotel',
        origin_id: null,
        destination_kind: kind === 'hotel_vehicle_route' || kind === 'activity_vehicle_route'
          ? 'vehicle'
          : kind === 'activity_route'
            ? 'activity'
            : kind === 'hotel_route'
              ? 'hotel'
              : null,
        destination_id: null,
        included: true,
        origin_zone: text(null),
        destination_zone: text(null),
        origin_place: text(null),
        destination_place: text(null),
        origin_lodging: text(null),
        destination_lodging: text(null),
        distance_km: text(null),
        duration_minutes: { value: 0, origin: 'edited', generated_value: 0 },
        instructions: text(null),
      },
    };
    const open = new Set(this.openRouteGroups());
    open.add('routes');
    this.openRouteGroups.set(open);
    this.state.set(withDocument(current, {
      ...current.document,
      blocks: [...current.document.blocks, block],
    }));
    this.selectedId.set(id);
  }

  dismissConflict(): void {
    const current = this.state();
    if (!current) return;
    this.state.set({ ...current, conflict: false });
  }

  heading(): string {
    const cover = this.document()?.blocks.find((block) => block.type === 'cover' && !block.removed);
    return cover ? blockTitle(cover) : 'Carnet';
  }

  inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  checkboxValue(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  onIncluded(blockId: string, included: boolean): void {
    const current = this.state();
    if (!current) return;
    this.state.set(withDocument(current, setRouteIncluded(current.document, blockId, included)));
  }

  setRecommendationTone(blockId: string, choice: 'purple' | 'automatic'): void {
    const current = this.state();
    const block = current ? blockById(current.document, blockId) : null;
    if (!current || !block || block.type !== 'regional_recommendation') return;
    const identified = block.content['identified'] === true
      && block.content['category'] === 'activity';
    const tone = choice === 'purple' && identified ? 'purple' : identified ? 'red' : 'black';
    const origin = tone === 'purple' ? 'edited' : 'generated';
    this.state.set(withDocument(current, {
      ...current.document,
      blocks: current.document.blocks.map((item) => item.id === blockId
        ? { ...item, content: { ...item.content, tone, tone_origin: origin } }
        : item),
    }));
  }

  addCatalogRecommendation(parentId: string, recommendationId: string | null): void {
    const current = this.state();
    const item = this.catalogRecommendations().find((row) => row.id === recommendationId);
    if (!current || !item) return;
    const exists = current.document.blocks.some(
      (block) => !block.removed && block.content['recommendation_id'] === item.id,
    );
    if (exists) {
      this.messages.add({ severity: 'info', summary: 'Esa recomendación ya está en el Carnet' });
      return;
    }
    const fileIds = new Set(
      current.document.blocks
        .filter((block) => block.type === 'activity' && block.visible && !block.removed)
        .map((block) => block.product_id)
        .filter((id): id is string => !!id),
    );
    const linked = new Set(item.activity_ids ?? []);
    if (item.activity_id) linked.add(item.activity_id);
    const identified = item.category === 'activity' && [...linked].some((id) => fileIds.has(id));
    const tone = identified ? 'red' : 'black';
    const text = (value: string | null) => ({
      value,
      origin: 'generated' as const,
      generated_value: value,
    });
    const id = `new-${crypto.randomUUID()}`;
    const block: CarnetBlock = {
      id,
      type: 'regional_recommendation',
      position: current.document.blocks.length,
      visible: true,
      removed: false,
      manual: true,
      source_detail_id: null,
      product_kind: null,
      product_id: null,
      parent_id: parentId,
      content: {
        recommendation_id: item.id,
        category: item.category,
        zone_id: item.zone_id,
        zone_name: text(item.zone_name),
        activity_id: item.activity_id,
        activity_ids: [...linked],
        identified,
        included: true,
        selection_origin: 'manual',
        tone,
        tone_origin: 'generated',
        name: text(item.name),
        activity_type: text(item.activity_type),
        opening_hours: text(item.opening_hours),
        phone: text(item.phone),
        latitude: text(item.latitude),
        longitude: text(item.longitude),
        url: text(item.url || null),
        duration_text: text(item.duration_text),
        difficulty_text: text(item.difficulty_text),
        description: text(item.description),
      },
    };
    this.state.set(withDocument(current, {
      ...current.document,
      blocks: [...current.document.blocks, block],
    }));
    this.selectedId.set(id);
  }

  numberValue(event: Event): number {
    return Number((event.target as HTMLInputElement).value) || 0;
  }

  toggleDays(): void {
    this.daysOpen.update((open) => !open);
  }

  routeGroupOpen(id: string): boolean {
    return this.openRouteGroups().has(id);
  }

  toggleRouteGroup(id: string): void {
    const next = new Set(this.openRouteGroups());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.openRouteGroups.set(next);
  }

  activityLeg(block: CarnetBlock): boolean {
    return block.type === 'itinerary_route' && routeIncludesActivity(block.content);
  }

  vehicleLeg(block: CarnetBlock): boolean {
    return block.type === 'itinerary_route' && (
      block.content['origin_kind'] === 'vehicle'
      || block.content['destination_kind'] === 'vehicle'
    );
  }

  routeListLabel(block: CarnetBlock): string {
    if (this.activityLeg(block) && this.vehicleLeg(block)) return 'Entre actividad y vehículo';
    if (this.vehicleLeg(block)) return 'Entre hotel y vehículo';
    if (this.activityLeg(block)) return 'Entre hoteles y actividades';
    return block.content['mode'] === 'place_to_place' ? 'Entre hoteles' : 'Entre zonas';
  }

  typeLabel(block: CarnetBlock): string {
    if (block.type === 'itinerary_route') return this.routeListLabel(block);
    return this.labels[block.type];
  }

  isDayOpen(id: string): boolean {
    return this.openDays().has(id);
  }

  toggleDay(id: string): void {
    const next = new Set(this.openDays());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.openDays.set(next);
  }

  select(id: string): void {
    this.selectedId.set(id);
    this.previewing.set(false);
  }

  dropStructure(event: CdkDragDrop<CarnetBlock[]>, blocks: CarnetBlock[]): void {
    const current = this.document();
    if (!current || this.structureFiltering() || event.previousIndex === event.currentIndex) return;
    this.edit(reorderListed(
      current,
      blocks.map((block) => block.id),
      event.previousIndex,
      event.currentIndex,
    ));
  }

  dropEntry(event: CdkDragDrop<string>): void {
    const current = this.document();
    if (!current) return;
    this.edit(moveDayEntry(
      current,
      event.previousContainer.data,
      event.previousIndex,
      event.container.data,
      event.currentIndex,
    ));
  }

  placeOnDay(dayId: string): void {
    const current = this.document();
    const selected = this.selectedId();
    if (!current || !selected || !dayId) return;
    if (selected.startsWith('new-')) {
      this.messages.add({
        severity: 'info',
        summary: 'Guarde el Carnet antes de colocar este bloque en un día',
      });
      return;
    }
    this.edit(attachBlockToDay(current, dayId, selected));
  }

  toggleVisible(block: CarnetBlock): void {
    const current = this.document();
    if (!current) return;
    this.edit(setVisible(current, block.id, !block.visible));
  }

  askRemove(block: CarnetBlock): void {
    this.confirmation.confirm({
      header: 'Eliminar bloque',
      message: `¿Eliminar «${blockTitle(block)}» de este Carnet? La Ficha AA no cambia.`,
      acceptLabel: 'Eliminar',
      rejectLabel: 'Cancelar',
      accept: () => {
        const current = this.document();
        if (!current) return;
        this.edit(markRemoved(current, block.id));
        if (this.selectedId() === block.id) this.selectedId.set(null);
      },
    });
  }

  pageMediaBase(): string {
    return apiUrl(`carnets/${this.carnetId}/media`);
  }

  asset(block: CarnetBlock): string | null {
    return pageAssetId(block);
  }

  onPageFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    const blockId = this.selectedId();
    if (!file || !blockId || !this.carnetId) return;
    this.carnets.uploadMedia(this.carnetId, file).subscribe({
      next: (asset) => {
        const current = this.document();
        if (!current) return;
        this.edit(setPageAsset(current, blockId, asset.id));
        if (asset.warning) {
          this.messages.add({
            severity: 'warn',
            summary: 'Imagen cargada',
            detail: asset.warning,
          });
        }
      },
      error: (error: { status?: number; error?: { detail?: string } }) => {
        const detail = typeof error.error?.detail === 'string'
          ? error.error.detail
          : error.status === 413
            ? 'El servidor rechazó el archivo por tamaño.'
            : 'No se pudo cargar la imagen';
        this.messages.add({ severity: 'error', summary: detail });
      },
    });
  }

  clearPage(blockId: string): void {
    const current = this.document();
    if (!current) return;
    this.edit(setPageAsset(current, blockId, null));
  }

  showsRentalNotice(block: CarnetBlock): boolean {
    if (block.type !== 'transport') return false;
    const notice = block.content['rental_notice'] as { origin?: string; value?: string | null } | undefined;
    if (notice?.origin === 'edited') return true;
    return rentalNoticeText(block).length > 0;
  }

  rentalNotice(block: CarnetBlock): string {
    return rentalNoticeText(block);
  }

  onRentalNotice(blockId: string, value: string): void {
    const current = this.document();
    if (!current) return;
    this.edit(setRentalNotice(current, blockId, value));
  }

  formatRental(area: HTMLTextAreaElement, blockId: string): void {
    this.applyFormat(area, 'bold', (value) => this.onRentalNotice(blockId, value));
  }

  onText(blockId: string, field: string, value: string): void {
    const current = this.document();
    if (!current) return;
    this.edit(setText(current, blockId, field, value));
  }

  private boldMarks(value: string): string {
    return value.replace(/<\/?b>/gi, '**');
  }

  organisationRows(block: CarnetBlock): Array<{
    date_label: string;
    region: string;
    lodging: string;
    stay: string;
    included: string;
  }> {
    const rows = block.content['organisation'];
    if (!Array.isArray(rows)) return [];
    return rows.map((row) => ({
      date_label: String(row?.date_label ?? ''),
      region: String(row?.region ?? ''),
      lodging: String(row?.lodging ?? ''),
      stay: String(row?.stay ?? row?.lodging ?? ''),
      included: this.boldMarks(String(row?.included ?? '')),
    }));
  }

  onOrganisation(
    blockId: string,
    index: number,
    field: 'date_label' | 'region' | 'stay' | 'included',
    value: string,
  ): void {
    const current = this.document();
    const block = current?.blocks.find((item) => item.id === blockId);
    if (!current || !block) return;
    const rows = this.organisationRows(block);
    const row = rows[index];
    if (!row) return;
    const next = { ...row, [field]: value };
    if (field === 'stay') next.lodging = value;
    rows[index] = next;
    this.edit(setOrganisation(current, blockId, rows));
  }

  addOrganisationRow(blockId: string): void {
    const current = this.document();
    const block = current?.blocks.find((item) => item.id === blockId);
    if (!current || !block) return;
    this.edit(setOrganisation(current, blockId, [
      ...this.organisationRows(block),
      { date_label: '', region: '', lodging: '', stay: '', included: '' },
    ]));
  }

  rentalOffer(block: CarnetBlock, index: number): RentalTrajetOffer | null {
    const current = this.document();
    const row = this.organisationRows(block)[index];
    if (!current || !row) return null;
    const day = this.dayForOrganisation(current, row.date_label);
    if (!day) return null;
    const hotel = this.hotelOnDay(current, day);
    const rentals = this.rentalsOnDay(current, day);
    if (!hotel?.product_id || !rentals.length) return null;
    const brands = rentals.map((item) => this.brandOf(item)).filter((item) => item.length > 0);
    const matched = this.branchChoices(brands);
    const branches = matched.length ? matched : this.branchChoices(null);
    if (!branches.length) return null;
    const hotelOption = this.routeOptions()?.hotels.find((item) => item.id === hotel.product_id);
    return {
      hotelId: hotel.product_id,
      hotelName: this.placeName(hotel),
      hotelZoneId: hotelOption?.zone_id ?? null,
      branches,
      providerMatched: matched.length > 0,
    };
  }

  toggleRentalTrajet(blockId: string, index: number): void {
    const open = this.rentalTrajet();
    this.rentalLookupToken += 1;
    this.rentalLookup.set(false);
    this.rentalBranchId.set(null);
    this.rentalMatch.set(undefined);
    this.rentalInstructions.set('');
    this.rentalDistance.set('');
    if (open?.blockId === blockId && open.index === index) {
      this.rentalTrajet.set(null);
      return;
    }
    this.rentalTrajet.set({ blockId, index });
  }

  pickRentalBranch(block: CarnetBlock, index: number, branchId: string): void {
    const id = branchId.trim();
    this.rentalBranchId.set(id || null);
    this.rentalMatch.set(undefined);
    this.rentalInstructions.set('');
    this.rentalDistance.set('');
    const offer = this.rentalOffer(block, index);
    if (!id || !offer) return;
    const token = ++this.rentalLookupToken;
    this.rentalLookup.set(true);
    this.travelRoutes.lookup('hotel', offer.hotelId, 'provider_branch', id).subscribe({
      next: (res) => {
        if (token !== this.rentalLookupToken) return;
        const found = res.items.find((item) =>
          item.origin_kind === 'hotel'
          && item.origin_id === offer.hotelId
          && item.destination_kind === 'provider_branch'
          && item.destination_id === id,
        ) ?? null;
        this.rentalLookup.set(false);
        this.rentalMatch.set(found);
        if (found) this.replaceCatalog(found);
      },
      error: () => {
        if (token !== this.rentalLookupToken) return;
        this.rentalLookup.set(false);
        this.messages.add({
          severity: 'warn',
          summary: 'No se pudo consultar si ese trayecto ya existe.',
        });
      },
    });
  }

  addMatchedRentalTrajet(block: CarnetBlock, index: number): void {
    const ready = this.rentalSelection(block, index);
    const match = this.rentalMatch();
    if (!ready || !match) return;
    const written = this.rentalInstructions().trim();
    const instructions = match.instructions.trim() || written;
    if (!instructions) {
      this.messages.add({ severity: 'warn', summary: 'Ese trayecto no tiene instrucciones.' });
      return;
    }
    if (match.instructions.trim()) {
      this.placeRentalTrajet(block.id, index, ready.offer, ready.branch, match);
      return;
    }
    this.rentalSaving.set(true);
    this.travelRoutes.update(match.id, { instructions }).subscribe({
      next: (updated) => {
        this.rentalSaving.set(false);
        this.replaceCatalog(updated);
        this.placeRentalTrajet(block.id, index, ready.offer, ready.branch, updated);
      },
      error: (err) => {
        this.rentalSaving.set(false);
        this.routeError(err, 'No se pudieron guardar las instrucciones.');
      },
    });
  }

  saveNewRentalTrajet(block: CarnetBlock, index: number): void {
    const ready = this.rentalSelection(block, index);
    if (!ready) return;
    const instructions = this.rentalInstructions().trim();
    const raw = this.rentalDistance().trim().replace(',', '.');
    const distance = Number(raw);
    if (!instructions || !raw || !Number.isFinite(distance) || distance < 0) {
      this.messages.add({
        severity: 'warn',
        summary: 'Escriba las instrucciones y la distancia.',
      });
      return;
    }
    if (!ready.offer.hotelZoneId || !ready.branch.zoneId) {
      this.messages.add({
        severity: 'warn',
        summary: 'El hotel o la sucursal no tiene zona.',
      });
      return;
    }
    this.rentalSaving.set(true);
    this.travelRoutes.create({
      mode: 'place_to_place',
      active: true,
      distance_km: distance,
      duration_minutes: null,
      instructions,
      origin_zone_id: ready.offer.hotelZoneId,
      destination_zone_id: ready.branch.zoneId,
      origin_kind: 'hotel',
      origin_id: ready.offer.hotelId,
      destination_kind: 'provider_branch',
      destination_id: ready.branch.id,
    }).subscribe({
      next: (created) => {
        this.rentalSaving.set(false);
        this.replaceCatalog(created);
        this.placeRentalTrajet(block.id, index, ready.offer, ready.branch, created);
      },
      error: (err) => {
        this.rentalSaving.set(false);
        this.routeError(err, 'No se pudo guardar el trayecto.');
      },
    });
  }

  removeOrganisationRow(blockId: string, index: number): void {
    const current = this.document();
    const block = current?.blocks.find((item) => item.id === blockId);
    if (!current || !block) return;
    this.edit(setOrganisation(
      current,
      blockId,
      this.organisationRows(block).filter((_, rowIndex) => rowIndex !== index),
    ));
  }

  private rentalSelection(block: CarnetBlock, index: number): {
    offer: RentalTrajetOffer;
    branch: RentalBranchChoice;
  } | null {
    const offer = this.rentalOffer(block, index);
    const branch = offer?.branches.find((item) => item.id === this.rentalBranchId());
    return offer && branch ? { offer, branch } : null;
  }

  private placeRentalTrajet(
    blockId: string,
    index: number,
    offer: RentalTrajetOffer,
    branch: RentalBranchChoice,
    route: TravelRoute,
  ): void {
    const current = this.state();
    const summary = current?.document.blocks.find((item) => item.id === blockId);
    if (!current || !summary) return;
    const rows = this.organisationRows(summary);
    const row = rows[index];
    if (!row) return;
    const chunk = this.trajetChunk(offer.hotelName, branch.name, route.instructions);
    const already = chunk.split('\n').every((line) => row.included.includes(line));
    if (!already) {
      rows[index] = {
        ...row,
        included: [row.included.trim(), chunk].filter((part) => part.length > 0).join('\n'),
      };
    }
    const placed = this.ensureRouteBlock(
      setOrganisation(current.document, blockId, rows),
      offer,
      branch,
      route,
    );
    this.state.set(withDocument(current, placed.document));
    if (placed.blockId) {
      const saved = new Set(this.savedCatalogRoutes());
      saved.add(placed.blockId);
      this.savedCatalogRoutes.set(saved);
    }
    const groups = new Set(this.openRouteGroups());
    groups.add('routes');
    this.openRouteGroups.set(groups);
    this.rentalTrajet.set(null);
    this.messages.add({
      severity: already && !placed.added ? 'info' : 'success',
      summary: already && !placed.added
        ? 'Ese trayecto ya está en esta fila.'
        : 'El trayecto quedó en la tabla y en Les trajets.',
    });
  }

  private ensureRouteBlock(
    document: NonNullable<EditorState['document']>,
    offer: RentalTrajetOffer,
    branch: RentalBranchChoice,
    route: TravelRoute,
  ): { document: NonNullable<EditorState['document']>; blockId: string | null; added: boolean } {
    const existing = document.blocks.find((item) =>
      item.type === 'itinerary_route'
      && !item.removed
      && item.content['origin_kind'] === 'hotel'
      && item.content['origin_id'] === offer.hotelId
      && item.content['destination_kind'] === 'provider_branch'
      && item.content['destination_id'] === branch.id
      && item.content['included'] !== false,
    );
    if (existing) return { document, blockId: existing.id, added: false };
    const parent = document.blocks.find(
      (item) => !item.removed && item.section_kind === 'route_collection',
    );
    const zoneName = (id: string | null | undefined) =>
      this.routeOptions()?.zones.find((zone) => zone.id === id)?.name ?? '';
    const text = (value: string | null) => ({
      value,
      origin: 'edited' as const,
      generated_value: null,
    });
    const distance = route.distance_km == null ? null : String(route.distance_km);
    const id = `new-${crypto.randomUUID()}`;
    const block: CarnetBlock = {
      id,
      type: 'itinerary_route',
      position: document.blocks.length,
      visible: true,
      removed: false,
      manual: true,
      source_detail_id: null,
      product_kind: null,
      product_id: null,
      parent_id: parent?.id ?? null,
      content: {
        catalog_route_id: route.id,
        mode: 'place_to_place',
        tone: 'excursion',
        pair: 'lodging',
        origin_kind: 'hotel',
        origin_id: offer.hotelId,
        destination_kind: 'provider_branch',
        destination_id: branch.id,
        included: true,
        origin_zone: text(zoneName(offer.hotelZoneId)),
        destination_zone: text(zoneName(branch.zoneId)),
        origin_place: text(offer.hotelName),
        destination_place: text(branch.name),
        origin_lodging: text(offer.hotelName),
        destination_lodging: text(branch.name),
        distance_km: text(distance),
        duration_minutes: { value: 0, origin: 'edited', generated_value: 0 },
        instructions: text(route.instructions),
      },
    };
    return {
      document: { ...document, blocks: [...document.blocks, block] },
      blockId: id,
      added: true,
    };
  }

  private trajetChunk(hotel: string, branch: string, instructions: string): string {
    return [`${hotel} - ${branch}`.trim(), instructions.trim()]
      .filter((part) => part.length > 0)
      .join('\n');
  }

  private dayForOrganisation(
    document: NonNullable<EditorState['document']>,
    label: string,
  ): CarnetBlock | null {
    const iso = this.parseOrganisationDate(label);
    if (!iso) return null;
    return organisationDays(document).find((day) => textOf(day.content, 'on_date') === iso) ?? null;
  }

  private parseOrganisationDate(label: string): string | null {
    const text = label.trim();
    const numeric = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
    if (numeric) {
      return `${numeric[3]}-${numeric[2].padStart(2, '0')}-${numeric[1].padStart(2, '0')}`;
    }
    const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
    if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
    const french = /^(\d{1,2})\s+(\S+)\s+(\d{4})$/.exec(this.foldName(text));
    if (!french) return null;
    const months = [
      'janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin',
      'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre',
    ];
    const month = months.indexOf(french[2]) + 1;
    if (!month) return null;
    return `${french[3]}-${String(month).padStart(2, '0')}-${french[1].padStart(2, '0')}`;
  }

  private hotelOnDay(
    document: NonNullable<EditorState['document']>,
    day: CarnetBlock,
  ): CarnetBlock | null {
    const onDate = textOf(day.content, 'on_date');
    if (!onDate) return null;
    const stays = entriesOf(day)
      .map((entry) => document.blocks.find((item) => item.id === entry.block_id))
      .filter((item): item is CarnetBlock =>
        !!item && item.type === 'hotel' && !item.removed && item.visible,
      );
    const sleeping = stays.find((hotel) => {
      const checkOut = textOf(hotel.content, 'check_out');
      return !checkOut || onDate < checkOut;
    });
    if (sleeping) return sleeping;
    const leaving = stays.find((hotel) => textOf(hotel.content, 'check_out') === onDate);
    if (leaving) return leaving;
    return document.blocks.find((item) =>
      item.type === 'hotel'
      && !item.removed
      && item.visible
      && textOf(item.content, 'check_out') === onDate,
    ) ?? null;
  }

  private rentalsOnDay(
    document: NonNullable<EditorState['document']>,
    day: CarnetBlock,
  ): CarnetBlock[] {
    const onDate = textOf(day.content, 'on_date');
    if (!onDate) return [];
    const linked = new Set(entriesOf(day).map((entry) => entry.block_id));
    return document.blocks.filter((block) => {
      if (!isRentalTransport(block) || block.removed || !block.visible) return false;
      const dates = this.dateList(block);
      return dates.includes(onDate) || (dates.length === 0 && linked.has(block.id));
    });
  }

  private branchChoices(brands: string[] | null): RentalBranchChoice[] {
    const wanted = brands?.map((item) => this.foldName(item)).filter((item) => item.length > 0) ?? null;
    const rows = this.providers().filter((provider) => {
      if (!wanted?.length) return true;
      const name = this.foldName(provider.name);
      return name.length > 0 && wanted.some((brand) =>
        name === brand || name.startsWith(brand) || brand.startsWith(name),
      );
    });
    const prefix = !wanted?.length || rows.length > 1;
    return rows.flatMap((provider) =>
      (provider.branches ?? []).map((branch) => ({
        id: branch.id,
        name: branch.name,
        zoneId: branch.zone_id,
        label: prefix ? `${provider.name} — ${branch.name}` : branch.name,
      })),
    );
  }

  private brandOf(block: CarnetBlock): string {
    return textOf(block.content, 'provider_label').split('/')[0].trim();
  }

  private placeName(block: CarnetBlock): string {
    return textOf(block.content, 'public_name').trim()
      || textOf(block.content, 'title').trim()
      || textOf(block.content, 'name').trim();
  }

  private dateList(block: CarnetBlock): string[] {
    const raw = block.content['dates'];
    const value = Array.isArray(raw)
      ? raw
      : raw && typeof raw === 'object' && Array.isArray((raw as { value?: unknown }).value)
        ? (raw as { value: unknown[] }).value
        : [];
    return value.filter((item): item is string => typeof item === 'string' && item.length > 0);
  }

  private replaceCatalog(route: TravelRoute): void {
    this.catalogRoutes.update((items) => [
      ...items.filter((item) => item.id !== route.id),
      route,
    ]);
  }

  private routeError(err: { error?: { detail?: unknown } }, fallback: string): void {
    const detail = err?.error?.detail;
    this.messages.add({
      severity: 'error',
      summary: typeof detail === 'string' ? detail : fallback,
    });
  }

  formatBody(
    area: HTMLTextAreaElement,
    blockId: string,
    kind: 'bold' | 'red' | 'bullet' | 'title',
  ): void {
    this.applyFormat(area, kind, (value) => this.onText(blockId, 'body', value));
  }

  formatRecommendation(
    area: HTMLInputElement | HTMLTextAreaElement,
    blockId: string,
    field: 'name' | 'description',
    kind: 'bold' | 'red' | 'purple',
  ): void {
    this.applyFormat(area, kind, (value) => this.onText(blockId, field, value));
  }

  private applyFormat(
    area: HTMLInputElement | HTMLTextAreaElement,
    kind: 'bold' | 'red' | 'purple' | 'bullet' | 'title',
    write: (value: string) => void,
  ): void {
    if (!area) return;
    const start = area.selectionStart ?? area.value.length;
    const end = area.selectionEnd ?? start;
    const next = applyRichMark(area.value, start, end, kind);
    write(next.value);
    setTimeout(() => {
      area.focus();
      area.setSelectionRange(next.caret, next.caret);
    });
  }

  onDate(blockId: string, field: string, value: string): void {
    const current = this.document();
    if (!current) return;
    this.edit(setDate(current, blockId, field, value));
  }

  onInt(blockId: string, field: string, value: number): void {
    const current = this.document();
    if (!current) return;
    this.edit(setInt(current, blockId, field, Number(value) || 0));
  }

  onCoords(blockId: string, field: string, latitude: string, longitude: string): void {
    const current = this.document();
    if (!current) return;
    this.edit(setCoords(current, blockId, field, latitude, longitude));
  }

  onPoints(blockId: string, field: string, value: string): void {
    const current = this.document();
    if (!current) return;
    this.edit(setPoints(current, blockId, field, value.split('\n')));
  }

  onAges(blockId: string, value: string): void {
    const current = this.document();
    if (!current) return;
    const ages = value.split(/[,\s]+/).map((item) => item.trim()).filter(Boolean).map(Number);
    this.edit(setAges(current, blockId, ages.filter((age) => !Number.isNaN(age))));
  }

  onDates(blockId: string, value: string): void {
    const current = this.document();
    if (!current) return;
    const dates = value.split('\n').map((item) => item.trim()).filter(Boolean);
    this.edit(setDates(current, blockId, dates));
  }

  onRoom(blockId: string, roomId: string, field: 'public_name' | 'description_fr' | 'recommendation_fr', value: string): void {
    const current = this.document();
    if (!current) return;
    this.edit(setRoomText(current, blockId, roomId, field, value));
  }

  onFlight(blockId: string, flightId: string, field: 'flight_number' | 'at_time', value: string): void {
    const current = this.document();
    if (!current) return;
    this.edit(setFlightText(current, blockId, flightId, field, value));
  }

  onFlightDate(blockId: string, flightId: string, value: string): void {
    const current = this.document();
    if (!current) return;
    this.edit(setFlightDate(current, blockId, flightId, value));
  }

  text(block: CarnetBlock, field: string): string {
    return textOf(block.content, field);
  }

  date(block: CarnetBlock, field: string): string {
    return dateOf(block.content, field);
  }

  number(block: CarnetBlock, field: string): number {
    return intOf(block.content, field);
  }

  coords(block: CarnetBlock, field: string) {
    return coordsOf(block.content, field);
  }

  points(block: CarnetBlock, field: string): string {
    return pointsOf(block.content, field).join('\n');
  }

  ages(block: CarnetBlock): string {
    return listOf(block.content, 'children_ages').join(', ');
  }

  dates(block: CarnetBlock): string {
    return listOf(block.content, 'dates').join('\n');
  }

  rooms(block: CarnetBlock) {
    return roomsOf(block).filter((room) => !room.removed);
  }

  flights(block: CarnetBlock) {
    return flightsOf(block).filter((flight) => !flight.removed);
  }

  entries(block: CarnetBlock) {
    return entriesOf(block);
  }

  titleOf(block: CarnetBlock): string {
    return blockTitle(block);
  }

  pending(block: CarnetBlock): boolean {
    return (
      sectionPending(block, this.document()?.blocks ?? [])
      || routeNeedsData(block)
      || rentalNeedsReservation(block)
      || recommendationNeedsImage(block)
    );
  }

  hasIssue(block: CarnetBlock): boolean {
    return this.issueIds().has(block.id);
  }

  hasIssueId(blockId: string): boolean {
    return this.issueIds().has(blockId);
  }

  markedPending(block: CarnetBlock): boolean {
    return this.pending(block) || this.hasIssue(block);
  }

  structureFiltering(): boolean {
    return this.structureQuery().trim().length > 0 || this.onlyPending();
  }

  shown(blocks: CarnetBlock[]): CarnetBlock[] {
    return blocks.filter((block) => this.matchesStructure(block));
  }

  shownDays(): CarnetBlock[] {
    return this.days().filter((day) =>
      this.matchesStructure(day)
      || this.entries(day).some((entry) => this.entryMatches(entry.block_id)),
    );
  }

  shownDayEntries(day: CarnetBlock) {
    const entries = this.entries(day);
    if (this.matchesStructure(day) && !this.onlyPending()) return entries;
    return entries.filter((entry) => this.entryMatches(entry.block_id));
  }

  private entryMatches(blockId: string): boolean {
    const document = this.document();
    const block = document ? blockById(document, blockId) : null;
    return block ? this.matchesStructure(block) : false;
  }

  private matchesStructure(block: CarnetBlock): boolean {
    if (this.onlyPending() && !this.markedPending(block)) return false;
    const query = this.structureQuery().trim().toLowerCase();
    if (!query) return true;
    if ((query === 'pendiente' || query === 'pendientes') && this.markedPending(block)) {
      return true;
    }
    const haystack = `${this.titleOf(block)} ${this.typeLabel(block)}`.toLowerCase();
    return haystack.includes(query);
  }

  catalogRecommendationId(block: CarnetBlock): string | null {
    const id = block.content['recommendation_id'];
    return typeof id === 'string' && id.trim() ? id : null;
  }

  editGlobalRecommendation(block: CarnetBlock): void {
    const id = this.catalogRecommendationId(block);
    if (!id) {
      this.messages.add({
        severity: 'warn',
        summary: 'Esta recomendación no está vinculada al catálogo global.',
      });
      return;
    }
    void this.router.navigate(['/configuraciones/recomendaciones'], {
      queryParams: { editar: id },
      state: {
        carnetFields: {
          name: this.text(block, 'name'),
          opening_hours: this.text(block, 'opening_hours'),
          phone: this.text(block, 'phone'),
          latitude: this.text(block, 'latitude'),
          longitude: this.text(block, 'longitude'),
          url: this.text(block, 'url'),
          duration_text: this.text(block, 'duration_text'),
          difficulty_text: this.text(block, 'difficulty_text'),
          description: this.text(block, 'description'),
        },
      },
    });
  }

  canSaveCatalogRoute(block: CarnetBlock): boolean {
    if (block.type !== 'itinerary_route' || this.savedCatalogRoutes().has(block.id)) return false;
    if (this.activityLeg(block)) {
      return this.text(block, 'instructions').trim().length > 0
        && this.number(block, 'duration_minutes') > 0;
    }
    if (block.content['mode'] === 'place_to_place') {
      const raw = this.text(block, 'distance_km').trim().replace(',', '.');
      const distance = Number(raw);
      return this.text(block, 'instructions').trim().length > 0
        && raw.length > 0
        && Number.isFinite(distance)
        && distance >= 0;
    }
    const distance = Number(this.text(block, 'distance_km').replace(',', '.'));
    return Number.isFinite(distance) && distance >= 0 && this.number(block, 'duration_minutes') > 0
      && this.text(block, 'distance_km').trim().length > 0;
  }

  saveCatalogRoute(block: CarnetBlock): void {
    const options = this.routeOptions();
    if (!options) {
      this.messages.add({ severity: 'warn', summary: 'El catálogo de zonas todavía no está disponible.' });
      return;
    }
    if (block.content['mode'] === 'place_to_place') {
      this.savePlaceRoute(block, options);
      return;
    }
    this.saveZoneRoute(block, options);
  }

  private saveZoneRoute(block: CarnetBlock, options: TravelRouteOptions): void {
    const origin = this.zoneMatch(options.zones, this.text(block, 'origin_zone'));
    const destination = this.zoneMatch(options.zones, this.text(block, 'destination_zone'));
    if (!origin || !destination) {
      this.messages.add({ severity: 'warn', summary: 'No se encontró la zona en el catálogo.' });
      return;
    }
    if (this.catalogRoutes().some((route) =>
      route.mode === 'zone_to_zone'
      && route.origin_zone_id === origin.id
      && route.destination_zone_id === destination.id
    )) {
      this.markCatalogSaved(block.id);
      this.messages.add({ severity: 'info', summary: 'Ese trayecto ya está en el catálogo.' });
      return;
    }
    const distance = Number(this.text(block, 'distance_km').replace(',', '.'));
    this.storeCatalogRoute(block, {
      mode: 'zone_to_zone',
      active: true,
      distance_km: distance,
      duration_minutes: this.number(block, 'duration_minutes'),
      instructions: this.text(block, 'instructions').trim(),
      origin_zone_id: origin.id,
      destination_zone_id: destination.id,
      origin_kind: null,
      origin_id: null,
      destination_kind: null,
      destination_id: null,
    });
  }

  catalogRouteLabel(block: CarnetBlock): string {
    if (this.activityLeg(block) && this.vehicleLeg(block)) {
      return 'trayectos entre actividades y vehículos';
    }
    if (this.vehicleLeg(block)) return 'trayectos entre hoteles y vehículos';
    if (this.activityLeg(block)) return 'trayectos entre hoteles y actividades';
    return block.content['mode'] === 'place_to_place'
      ? 'trayectos entre hoteles'
      : 'trayectos entre zonas';
  }

  private savePlaceRoute(block: CarnetBlock, options: TravelRouteOptions): void {
    const activity = this.activityLeg(block);
    let origin = this.routeEndpoint(block, 'origin', options, activity);
    let destination = this.routeEndpoint(block, 'destination', options, activity);
    if (!origin || !destination) {
      this.messages.add({
        severity: 'warn',
        summary: activity
          ? 'No se encontró el hotel, la actividad o el vehículo en el catálogo.'
          : 'No se encontró el hotel o el vehículo en el catálogo.',
      });
      return;
    }
    if (origin.kind === 'vehicle') origin = { ...origin, zone_id: destination.zone_id };
    if (destination.kind === 'vehicle') destination = { ...destination, zone_id: origin.zone_id };
    if (!origin.zone_id || !destination.zone_id) {
      this.messages.add({
        severity: 'warn',
        summary: 'El establecimiento elegido no tiene zona.',
      });
      return;
    }
    if (this.catalogRoutes().some((route) =>
      route.mode === 'place_to_place'
      && route.origin_kind === origin.kind
      && route.origin_id === origin.id
      && route.destination_kind === destination.kind
      && route.destination_id === destination.id
    )) {
      this.markCatalogSaved(block.id);
      this.messages.add({ severity: 'info', summary: 'Ese trayecto ya está en el catálogo.' });
      return;
    }
    const rawDistance = this.text(block, 'distance_km').trim();
    const distance = Number(rawDistance.replace(',', '.'));
    const timed = activity || origin.kind === 'vehicle' || destination.kind === 'vehicle';
    this.storeCatalogRoute(block, {
      mode: 'place_to_place',
      active: true,
      distance_km: timed || !Number.isFinite(distance) ? null : distance,
      duration_minutes: timed ? this.number(block, 'duration_minutes') : null,
      instructions: this.text(block, 'instructions').trim(),
      origin_zone_id: origin.zone_id,
      destination_zone_id: destination.zone_id,
      origin_kind: origin.kind,
      origin_id: origin.id,
      destination_kind: destination.kind,
      destination_id: destination.id,
    });
  }

  private storeCatalogRoute(block: CarnetBlock, body: Parameters<TravelRouteService['create']>[0]): void {
    this.travelRoutes.create(body).subscribe({
      next: (created) => {
        this.catalogRoutes.update((items) => [...items, created]);
        this.markCatalogSaved(block.id);
        this.messages.add({ severity: 'success', summary: 'Trayecto guardado en el catálogo.' });
      },
      error: (err) => {
        const detail = err?.error?.detail;
        this.messages.add({
          severity: 'error',
          summary: typeof detail === 'string' ? detail : 'No se pudo guardar el trayecto.',
        });
      },
    });
  }

  private markCatalogSaved(blockId: string): void {
    const next = new Set(this.savedCatalogRoutes());
    next.add(blockId);
    this.savedCatalogRoutes.set(next);
  }

  private zoneMatch(zones: { id: string; name: string }[], name: string) {
    const folded = this.foldName(name);
    const found = zones.filter((zone) => this.foldName(zone.name) === folded);
    return found.length === 1 ? found[0] : null;
  }

  private routeEndpoint(
    block: CarnetBlock,
    side: 'origin' | 'destination',
    options: TravelRouteOptions,
    activity: boolean,
  ): { id: string; zone_id: string | null; kind: PlaceKind } | null {
    const lodging = this.text(
      block,
      side === 'origin' ? 'origin_lodging' : 'destination_lodging',
    );
    const place = this.text(block, side === 'origin' ? 'origin_place' : 'destination_place');
    const stored = this.storedEndpoint(block, side, options);
    if (stored) return stored;
    const label = (lodging || place).trim();
    if (!label) return null;
    const kind: PlaceKind = activity && !lodging.trim() ? 'activity' : 'hotel';
    const catalog = kind === 'activity' ? options.activities : options.hotels;
    return this.placeFromDocument(kind, label, catalog) ?? this.placeMatch(catalog, label, kind);
  }

  private storedEndpoint(
    block: CarnetBlock,
    side: 'origin' | 'destination',
    options: TravelRouteOptions,
  ): { id: string; zone_id: string | null; kind: PlaceKind } | null {
    const kind = block.content[side === 'origin' ? 'origin_kind' : 'destination_kind'];
    const id = block.content[side === 'origin' ? 'origin_id' : 'destination_id'];
    if (kind !== 'hotel' && kind !== 'activity' && kind !== 'provider_branch' && kind !== 'vehicle') {
      return null;
    }
    if (typeof id !== 'string' || !id) return null;
    const catalog = kind === 'activity'
      ? options.activities
      : kind === 'provider_branch'
        ? options.branches
        : kind === 'vehicle'
          ? options.vehicles ?? []
          : options.hotels;
    const found = catalog.find((place) => place.id === id);
    return found ? { id: found.id, zone_id: found.zone_id, kind } : null;
  }

  private placeFromDocument(
    kind: 'hotel' | 'activity',
    label: string,
    catalog: RouteOptionPlace[],
  ): { id: string; zone_id: string | null; kind: PlaceKind } | null {
    const folded = this.foldName(label);
    const ids = new Set(
      (this.document()?.blocks ?? [])
        .filter((item) => item.type === kind && !item.removed && item.product_id)
        .filter((item) => this.foldName(this.text(item, 'public_name')) === folded)
        .map((item) => item.product_id as string),
    );
    if (ids.size !== 1) return null;
    const found = catalog.find((place) => place.id === [...ids][0]);
    return found ? { id: found.id, zone_id: found.zone_id, kind } : null;
  }

  private placeMatch(places: RouteOptionPlace[], name: string, kind: PlaceKind) {
    const folded = this.foldName(name);
    const found = places.filter((place) =>
      this.placeNames(place, kind).some((candidate) => this.foldName(candidate) === folded),
    );
    if (found.length !== 1) return null;
    const place = found[0];
    return { id: place.id, zone_id: place.zone_id, kind };
  }

  private placeNames(place: RouteOptionPlace, kind: PlaceKind): string[] {
    const names = [place.name, place.file_aa_name ?? ''];
    if (kind === 'activity') names.push(this.activityDisplayName(place.name));
    return names.filter((item) => item.trim().length > 0);
  }

  private activityDisplayName(name: string): string {
    const parts = name.split(/\s*\/\s*/).map((part) => part.trim()).filter(Boolean);
    return parts.length >= 2 ? parts[1] : parts[0] ?? '';
  }

  private foldName(value: string): string {
    return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es').replace(/\s+/g, ' ').trim();
  }

  routeAlert(block: CarnetBlock): string {
    if (!routeNeedsData(block)) return '';
    if (block.content['mode'] === 'place_to_place') {
      return 'No hay una ruta entre estos establecimientos en el sentido del viaje. Escriba las instrucciones de llegada, o elimine la línea.';
    }
    return 'No hay un trayecto entre estas zonas, tampoco al revés. Complete distancia y duración, o elimine la línea.';
  }

  edited(block: CarnetBlock, field?: string): boolean {
    if (!field) return blockWasEdited(block);
    return isEditedField(block.content, field);
  }

  entryTitle(blockId: string): string {
    const block = this.document()?.blocks.find((item) => item.id === blockId);
    return block ? blockTitle(block) : 'Servicio';
  }

  entryRole(role: string): string {
    if (role === 'included') return 'Incluido';
    if (role === 'stay') return 'Estadía';
    if (role === 'transport') return 'Transporte';
    return 'Actividad';
  }

  warningLabel(warning: CarnetWarning): string {
    return warningText(warning.code, warning.message);
  }

  statusLabel(): string {
    return sourceStatusLabel(this.sourceStatus());
  }

  private edit(document: EditorState['document']): void {
    const current = this.state();
    if (!current) return;
    this.state.set(withDocument(current, document));
  }

  private applyServer(view: CarnetView): void {
    const next = loadEditor(view);
    this.state.set(next);
    this.warnings.set(view.draft.warnings ?? []);
    this.updatedAt.set(view.draft.updated_at || view.updated_at);
    this.fileAaId.set(view.file_aa_id);
    this.status.set(view.status);
    this.publication.set(view.publication);
    this.loadPublicationExtras();
    if (this.selectedId() && !next.document.blocks.some((block) => block.id === this.selectedId())) {
      this.selectedId.set(next.document.blocks[0]?.id ?? null);
    }
  }

  onStructured(view: CarnetView): void {
    this.applyServer(view);
    this.structuring.set(false);
    this.messages.add({
      severity: 'info',
      summary: 'Estructura actualizada',
      detail: 'El borrador cambió. La revisión publicada no se modificó.',
    });
  }

  onSynced(view: CarnetView): void {
    this.applyServer(view);
    this.examining.set(false);
    this.loadSource();
    this.messages.add({
      severity: 'info',
      summary: 'Borrador actualizado',
      detail: 'Hay cambios pendientes de publicación. El Carnet publicado no cambió.',
    });
  }

  askPublish(): void {
    if (this.dirty() || this.validation().length || this.publishing()) return;
    const sourceNote = this.sourceStatus() === 'changed'
      ? ' La Ficha AA tiene cambios posteriores. Publicar no los mezcla ni reescribe el borrador.'
      : '';
    this.confirmation.confirm({
      header: 'Publicar Carnet',
      message: `Se creará una revisión nueva. El viajero verá esa versión hasta la siguiente publicación.${sourceNote}`,
      acceptLabel: 'Publicar',
      rejectLabel: 'Cancelar',
      accept: () => this.publish(),
    });
  }

  publish(): void {
    const current = this.state();
    if (!current) return;
    this.publishing.set(true);
    this.carnets.publish(this.carnetId, current.lockVersion).subscribe({
      next: (view) => {
        this.publishing.set(false);
        this.applyServer(view);
        this.messages.add({ severity: 'success', summary: 'Carnet publicado' });
      },
      error: (err: { status?: number; error?: { detail?: { errors?: string[] } } }) => {
        this.publishing.set(false);
        if (err.status === 409) {
          this.state.set(keepLocalAfterConflict(current));
          this.messages.add({
            severity: 'warn',
            summary: 'Otro usuario modificó el Carnet',
            detail: 'No se publicó. Los cambios de esta pantalla se conservan.',
          });
          return;
        }
        const errors = err.error?.detail?.errors ?? [];
        this.messages.add({
          severity: 'error',
          summary: 'No se pudo publicar',
          detail: errors[0] ?? 'Revise el contenido visible.',
        });
      },
    });
  }

  copyLink(): void {
    const path = this.publicPath();
    if (!path) return;
    const url = `${window.location.origin}${path}`;
    void navigator.clipboard.writeText(url).then(() => {
      this.messages.add({ severity: 'success', summary: 'Enlace copiado' });
    });
  }

  openPublished(): void {
    const path = this.publicPath();
    if (path) window.open(path, '_blank', 'noopener,noreferrer');
  }

  downloadDraft(style: CarnetPdfStyle): void {
    if (!this.carnetId || this.downloading()) return;
    this.downloading.set(this.pdfWaitMessage(style));
    const filename = carnetPdfFilename(tripTitleOf(this.document()), style);
    this.carnets.draftPdf(this.carnetId, style).subscribe({
      next: (blob) => {
        this.downloading.set(null);
        this.carnets.saveBlob(blob, filename);
      },
      error: () => {
        this.downloading.set(null);
        this.messages.add({ severity: 'error', summary: 'No se pudo generar el PDF' });
      },
    });
  }

  downloadRevision(revisionNumber: number, style: CarnetPdfStyle): void {
    if (!this.carnetId || this.downloading()) return;
    this.downloading.set(this.pdfWaitMessage(style));
    const filename = carnetPdfFilename(tripTitleOf(this.document()), style);
    this.carnets.revisionPdf(this.carnetId, revisionNumber, style).subscribe({
      next: (blob) => {
        this.downloading.set(null);
        this.carnets.saveBlob(blob, filename);
      },
      error: () => {
        this.downloading.set(null);
        this.messages.add({ severity: 'error', summary: 'No se pudo descargar la revisión' });
      },
    });
  }

  private pdfWaitMessage(style: CarnetPdfStyle): string {
    return style === 'simple'
      ? 'Preparando el PDF simplificado.'
      : 'Preparando el PDF ilustrado. Incluye las fotos y puede tardar un poco.';
  }

  askRevoke(): void {
    this.confirmation.confirm({
      header: 'Revocar enlace',
      message: 'El enlace actual dejará de abrir el Carnet. La revisión publicada se conserva.',
      acceptLabel: 'Revocar',
      rejectLabel: 'Cancelar',
      accept: () => this.revoke(),
    });
  }

  askRotate(): void {
    this.confirmation.confirm({
      header: 'Rotar enlace',
      message: 'El enlace anterior dejará de funcionar. El nuevo permanece hasta que lo rote de nuevo.',
      acceptLabel: 'Rotar',
      rejectLabel: 'Cancelar',
      accept: () => this.rotate(),
    });
  }

  private revoke(): void {
    this.carnets.revokeLink(this.carnetId).subscribe({
      next: (publication) => {
        this.publication.set(publication);
        this.publicPath.set(null);
        this.messages.add({ severity: 'success', summary: 'Enlace revocado' });
      },
      error: () => this.messages.add({ severity: 'error', summary: 'No se pudo revocar el enlace' }),
    });
  }

  private rotate(): void {
    this.carnets.rotateLink(this.carnetId).subscribe({
      next: (link) => {
        this.publicPath.set(link.state === 'active' ? link.path : null);
        const current = this.publication();
        if (current) this.publication.set({ ...current, link_state: link.state });
        this.messages.add({ severity: 'success', summary: 'Enlace actualizado' });
      },
      error: () => this.messages.add({ severity: 'error', summary: 'No se pudo rotar el enlace' }),
    });
  }

  private loadPublicationExtras(): void {
    this.carnets.revisions(this.carnetId).subscribe({
      next: (body) => this.revisions.set(body.items),
      error: () => this.revisions.set([]),
    });
    this.carnets.publicLink(this.carnetId).subscribe({
      next: (link) => this.publicPath.set(link.state === 'active' ? link.path : null),
      error: () => this.publicPath.set(null),
    });
  }

  private loadSource(): void {
    this.carnets.sourceStatus(this.carnetId).subscribe({
      next: (status) => this.sourceStatus.set(status.status),
      error: () => this.sourceStatus.set('unavailable'),
    });
  }
}
