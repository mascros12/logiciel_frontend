import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import {
  Quotation, QuotationFull, QuotationListResponse, QuotationLine,
  QuotationCreate, QuotationUpdate, QuotationCloneRequest, QuotationVersion,
  AddVehicleRequest, AddRoomRequest, AddActivityRequest,
  QuotationSummary,
  QuotationAuditLog,
  FileAAGenerateRequest,
  FileAAWithDetails,
  FileAADetailRow,
  FileAADetailPatch,
  FileAADetailSourceOption,
  FileAADetailCreateBody,
  FileAARoomCatalogOption,
  FileAAActivityCatalogOption,
  FileAAVehicleCatalogOption,
} from '../models/quotation.model';
import { apiUrl } from '../config/api.config';

@Injectable({ providedIn: 'root' })
export class QuotationService {
  private url = apiUrl('/quotations');

  constructor(private http: HttpClient) {}

  getAll(page = 1, pageSize = 1000, options?: { onlyDeleted?: boolean }) {
    const params = new HttpParams()
      .set('page', page)
      .set('page_size', pageSize)
      .set('only_deleted', options?.onlyDeleted ? 'true' : 'false');
    return this.http.get<QuotationListResponse>(this.url, { params });
  }

  getById(id: string) {
    return this.http.get<QuotationFull>(`${this.url}/${id}`);
  }

  getVersionLines(quotationId: string, versionId: string) {
    return this.http.get<QuotationLine[]>(
      `${this.url}/${quotationId}/versions/${versionId}/lines`
    );
  }

  syncCalendar(quotationId: string, versionId: string, body: { from_date: string; to_date: string }) {
    return this.http.post<{ ok: boolean; from_date: string; to_date: string }>(
      `${this.url}/${quotationId}/versions/${versionId}/sync-calendar`,
      body
    );
  }

  /** Desplaza todos los días de la agenda y las fechas del viaje según la nueva primera fecha. */
  shiftItineraryDates(quotationId: string, versionId: string, body: { new_first_date: string }) {
    return this.http.post<{
      ok: boolean;
      delta_days: number;
      old_first: string;
      new_first: string;
    }>(`${this.url}/${quotationId}/versions/${versionId}/shift-itinerary-dates`, body);
  }

  /**
   * Reordena el contenido de los días: mismo conjunto de fechas calendario, distinta asignación por línea.
   * Debe incluir todos los ids de línea de la versión, sin duplicados.
   */
  reorderVersionLines(quotationId: string, versionId: string, body: { line_ids_in_order: string[] }) {
    return this.http.post<{ ok: boolean; lines: number }>(
      `${this.url}/${quotationId}/versions/${versionId}/reorder-lines`,
      body
    );
  }

  /**
   * Inserta días vacíos al inicio (after_line_id null) o después de la línea indicada; desplaza fechas posteriores.
   */
  insertLineDays(
    quotationId: string,
    versionId: string,
    body: { after_line_id: string | null; count: number }
  ) {
    return this.http.post<{ ok: boolean; inserted: number }>(
      `${this.url}/${quotationId}/versions/${versionId}/insert-line-days`,
      body
    );
  }

  /** Quita líneas-día (soft delete) y compacta fechas del resto del itinerario. */
  removeVersionLines(quotationId: string, versionId: string, body: { line_ids: string[] }) {
    return this.http.post<{ ok: boolean; removed: number }>(
      `${this.url}/${quotationId}/versions/${versionId}/remove-line-days`,
      body
    );
  }

  create(body: QuotationCreate) {
    return this.http.post<Quotation>(this.url, body);
  }

  clone(id: string, body: QuotationCloneRequest) {
    return this.http.post<Quotation>(`${this.url}/${id}/clone`, body);
  }

  update(id: string, body: QuotationUpdate) {
    return this.http.patch<Quotation>(`${this.url}/${id}`, body);
  }

  reassignCreator(id: string, createdById: string) {
    return this.http.patch<Quotation>(`${this.url}/${id}/creator`, {
      created_by_id: createdById,
    });
  }

  delete(id: string) {
    return this.http.delete(`${this.url}/${id}`);
  }

  restore(id: string) {
    return this.http.post(`${this.url}/${id}/restore`, {});
  }

  createVersion(quotationId: string, notes?: string, sourceVersionId?: string) {
    return this.http.post<QuotationVersion>(
      `${this.url}/${quotationId}/versions`,
      { notes, source_version_id: sourceVersionId ?? null },
    );
  }

  updateVersionNotes(quotationId: string, versionId: string, notes: string | null) {
    return this.http.patch<QuotationVersion>(
      `${this.url}/${quotationId}/versions/${versionId}`,
      { notes },
    );
  }

  deleteVersion(quotationId: string, versionId: string) {
    return this.http.delete<void>(`${this.url}/${quotationId}/versions/${versionId}`);
  }

  recalculate(
    quotationId: string,
    versionId: string,
    body: { reprice_inherited?: boolean } = { reprice_inherited: true }
  ) {
    return this.http.post<Quotation>(
      `${this.url}/${quotationId}/versions/${versionId}/recalculate`,
      body
    );
  }

  addVehicle(quotationId: string, versionId: string, body: AddVehicleRequest) {
    return this.http.post(
      `${this.url}/${quotationId}/versions/${versionId}/vehicles`, body
    );
  }

  addRoom(quotationId: string, versionId: string, body: AddRoomRequest) {
    return this.http.post(
      `${this.url}/${quotationId}/versions/${versionId}/rooms`, body
    );
  }

  addActivity(quotationId: string, versionId: string, body: AddActivityRequest) {
    return this.http.post(
      `${this.url}/${quotationId}/versions/${versionId}/activities`, body
    );
  }

  generateFileAA(quotationId: string, body: FileAAGenerateRequest) {
    return this.http.post<FileAAWithDetails>(`${this.url}/${quotationId}/file-aa`, body);
  }

  /** Última Ficha AA de la cotización (404 si no existe). */
  getLatestFileAA(quotationId: string) {
    return this.http.get<FileAAWithDetails>(`${this.url}/${quotationId}/file-aa/latest`);
  }

  /** Ficha AA asociada a una versión específica (404 si no fue generada aún). */
  getFileAAByVersion(quotationId: string, versionId: string) {
    return this.http.get<FileAAWithDetails>(`${this.url}/${quotationId}/file-aa/version/${versionId}`);
  }

  getFileAA(fileId: string) {
    return this.http.get<FileAAWithDetails>(`${this.url}/file-aa/${fileId}`);
  }

  patchFileAADetail(detailId: string, body: FileAADetailPatch) {
    return this.http.patch<FileAADetailRow>(`${this.url}/details/${detailId}`, body);
  }

  /** Servicios del itinerario actual por categoría (hotel, actividad, vehículo). */
  getFichaDetailSourceOptions(quotationId: string, category: 'room' | 'activity' | 'vehicle') {
    const params = new HttpParams().set('category', category);
    return this.http.get<FileAADetailSourceOption[]>(
      `${this.url}/${quotationId}/file-aa/detail-source-options`,
      { params },
    );
  }

  /** Catálogo completo de habitaciones (tablas Hotel + Room) para Ficha AA. */
  getFichaRoomCatalog() {
    return this.http.get<FileAARoomCatalogOption[]>(`${this.url}/file-aa/room-catalog`);
  }

  getFichaActivityCatalog() {
    return this.http.get<FileAAActivityCatalogOption[]>(`${this.url}/file-aa/activity-catalog`);
  }

  getFichaVehicleCatalog() {
    return this.http.get<FileAAVehicleCatalogOption[]>(`${this.url}/file-aa/vehicle-catalog`);
  }

  createFileAADetailRow(fileId: string, body: FileAADetailCreateBody) {
    return this.http.post<FileAADetailRow>(`${this.url}/file-aa/${fileId}/details`, body);
  }

  removeRoomSlotFromFileAADetail(detailId: string, slotIndex: number) {
    return this.http.delete<FileAAWithDetails>(
      `${this.url}/details/${detailId}/room-slots/${slotIndex}`,
    );
  }

  removeStaySegmentFromFileAADetail(
    detailId: string,
    segmentIndex: number,
    slotIndex?: number | null,
  ) {
    let params = new HttpParams();
    if (slotIndex !== null && slotIndex !== undefined) {
      params = params.set('slot_index', String(slotIndex));
    }
    return this.http.delete<FileAAWithDetails>(
      `${this.url}/details/${detailId}/stay-segments/${segmentIndex}`,
      { params },
    );
  }

  reorderFileAADetails(fileId: string, body: { detail_ids_in_order: string[] }) {
    return this.http.post<FileAAWithDetails>(
      `${this.url}/file-aa/${fileId}/details/reorder`,
      body,
    );
  }

  recalculateFileAASystemPrices(fileId: string) {
    return this.http.post<FileAAWithDetails>(
      `${this.url}/file-aa/${fileId}/recalculate-system-prices`,
      {},
    );
  }

  attachActivityToHotel(hotelDetailId: string, activityDetailId: string) {
    return this.http.post<FileAAWithDetails>(
      `${this.url}/details/${hotelDetailId}/attach-activity/${activityDetailId}`,
      {},
    );
  }

  attachActivityToActivity(anchorDetailId: string, activityDetailId: string) {
    return this.http.post<FileAAWithDetails>(
      `${this.url}/details/${anchorDetailId}/attach-activity-to-activity/${activityDetailId}`,
      {},
    );
  }

  detachActivityFromHotel(hotelDetailId: string, activityDetailId: string) {
    return this.http.post<FileAAWithDetails>(
      `${this.url}/details/${hotelDetailId}/detach-activity/${activityDetailId}`,
      {},
    );
  }

  attachVehicleToHotel(hotelDetailId: string, vehicleDetailId: string) {
    return this.http.post<FileAAWithDetails>(
      `${this.url}/details/${hotelDetailId}/attach-vehicle/${vehicleDetailId}`,
      {},
    );
  }

  detachVehicleFromHotel(hotelDetailId: string, vehicleDetailId: string) {
    return this.http.post<FileAAWithDetails>(
      `${this.url}/details/${hotelDetailId}/detach-vehicle/${vehicleDetailId}`,
      {},
    );
  }

  detachActivityFromActivity(anchorDetailId: string, activityDetailId: string) {
    return this.http.post<FileAAWithDetails>(
      `${this.url}/details/${anchorDetailId}/detach-activity-from-activity/${activityDetailId}`,
      {},
    );
  }

  mergeFichaTransferVehicles(fileId: string) {
    return this.http.post<FileAAWithDetails>(
      `${this.url}/file-aa/${fileId}/merge-transfer-vehicles`,
      {},
    );
  }

  attachTransferToVehicle(sourceDetailId: string, targetDetailId: string) {
    return this.http.post<FileAAWithDetails>(
      `${this.url}/details/${sourceDetailId}/attach-transfer-to-vehicle/${targetDetailId}`,
      {},
    );
  }

  deleteFileAADetail(detailId: string) {
    return this.http.delete<void>(`${this.url}/details/${detailId}`);
  }

  /** Archiva la Ficha AA completa (soft-delete). */
  deleteFileAA(fileId: string) {
    return this.http.delete<void>(`${this.url}/file-aa/${fileId}`);
  }

  /** Restaura una fila marcada en rojo (sustitución / baja) a estado normal. */
  restoreFileAADetail(detailId: string) {
    return this.http.post<FileAADetailRow>(`${this.url}/details/${detailId}/restore`, {});
  }

  updateFileAA(
    fileId: string,
    body: { header_color?: string; observations?: string; reminder?: string },
  ) {
    return this.http.patch<FileAAWithDetails>(`${this.url}/file-aa/${fileId}`, body);
  }

  /** Documento LibreOffice ODT con resumen y tabla de la Ficha AA (blob + cabecera para nombre de archivo). */
  downloadFichaAAOdt(fileId: string, generatedDisplay?: string) {
    const opts: { responseType: 'blob'; observe: 'response'; params?: HttpParams } = {
      responseType: 'blob',
      observe: 'response',
    };
    if (generatedDisplay) {
      opts.params = new HttpParams().set('generated_display', generatedDisplay);
    }
    return this.http.get(`${this.url}/file-aa/${fileId}/odt`, opts);
  }

  /** PDF con resumen y tabla de la Ficha AA (blob + cabecera para nombre de archivo). */
  downloadFichaAAPdf(fileId: string, generatedDisplay?: string) {
    const opts: { responseType: 'blob'; observe: 'response'; params?: HttpParams } = {
      responseType: 'blob',
      observe: 'response',
    };
    if (generatedDisplay) {
      opts.params = new HttpParams().set('generated_display', generatedDisplay);
    }
    return this.http.get(`${this.url}/file-aa/${fileId}/pdf`, opts);
  }

  /** Envía correo de solicitud al proveedor para una fila de la Ficha AA (vehículo: adjuntos + plantilla corta). */
  sendFileAADetailReservationEmail(fileId: string, detailId: string) {
    return this.http.post<{ message: string }>(
      `${this.url}/file-aa/${fileId}/send/${detailId}`,
      {},
    );
  }

  /** Vista previa del PDF que se adjuntará al enviar correo de una fila de Ficha AA. */
  previewFileAADetailReservationPdf(fileId: string, detailId: string) {
    return this.http.get(`${this.url}/file-aa/${fileId}/send/${detailId}/preview-pdf`, {
      responseType: 'blob',
    });
  }

  getSummary(quotationId: string, versionId: string) {
    return this.http.get<QuotationSummary>(
      `${this.url}/${quotationId}/versions/${versionId}/summary`
    );
  }

  getAuditLogs(quotationId: string, versionId: string) {
    return this.http.get<QuotationAuditLog[]>(
      `${this.url}/${quotationId}/versions/${versionId}/audit-logs`
    );
  }

  getAllAuditLogs(quotationId?: string) {
    let params = new HttpParams();
    if (quotationId) params = params.set('quotation_id', quotationId);
    return this.http.get<QuotationAuditLog[]>(`${this.url}/audit-logs`, { params });
  }

  deleteVehicle(id: string) {
    return this.http.delete(apiUrl(`/quotations/vehicles/${id}`));
  }
  
  deleteRoom(id: string) {
    return this.http.delete(apiUrl(`/quotations/rooms/${id}`));
  }
  
  deleteActivity(id: string) {
    return this.http.delete(apiUrl(`/quotations/activities/${id}`));
  }
}