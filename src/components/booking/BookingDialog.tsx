import React, { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Calendar } from '@/components/ui/calendar';
import { AlertCircle, Info, Clock, Calendar as CalendarDays, X, Loader2, Image as ImageIcon } from 'lucide-react';
import { format, differenceInDays, addDays, isWithinInterval, parseISO, areIntervalsOverlapping, isBefore } from 'date-fns';
import { es } from 'date-fns/locale';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Billboard } from '@/hooks/useBillboards';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useNavigate } from '@/lib/router-compat';
import type { DateRange } from 'react-day-picker';
import { useMapboxToken } from '@/contexts/MapboxTokenContext';
import { structureKey, normalizeFaceLabel } from '@/lib/billboardFaces';
import FaceSelector from './FaceSelector';
import PaymentStep from './PaymentStep';
import BookingSuccessScreen from './BookingSuccessScreen';

interface BookingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  billboard: Billboard & { is_digital?: boolean | undefined };
}

interface ExistingBooking {
  id: string;
  start_date: string;
  end_date: string;
  status: string;
}

const BookingDialog: React.FC<BookingDialogProps> = ({
  open,
  onOpenChange,
  billboard: billboardProp,
}) => {
  const { token: mapboxToken } = useMapboxToken();
  const [faceRows, setFaceRows] = useState<any[]>([]);
  const [faceId, setFaceId] = useState<string>(billboardProp.id);
  const billboard = (faceRows.find(f => f.id === faceId) ?? billboardProp) as typeof billboardProp;

  // Otras caras de la misma estructura: el anunciante elige cuál reservar
  useEffect(() => {
    if (!open) return;
    setFaceId(billboardProp.id);
    let cancelled = false;
    (async () => {
      const { data } = await supabase.from('billboards').select('*').eq('owner_id', billboardProp.owner_id);
      if (cancelled || !data) return;
      const key = structureKey(billboardProp as any);
      const same = data
        .filter((b: any) => structureKey(b) === key && (b.is_available || b.id === billboardProp.id))
        .sort((a: any, b: any) => (a.face_label && b.face_label ? a.face_label.localeCompare(b.face_label) : String(a.created_at).localeCompare(String(b.created_at))));
      setFaceRows(same.length > 1 ? same : []);
    })();
    return () => { cancelled = true; };
  }, [open, billboardProp.id]);

  const { user } = useAuth();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  
  const minCampaignDays = (billboard as any).min_campaign_days ?? 0;
  const minAdvanceBookingDays = (billboard as any).min_advance_booking_days ?? 7;
  const isDigital = (billboard as any).is_digital === true;
  
  const earliestStartDate = addDays(new Date(), minAdvanceBookingDays);
  
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [message, setMessage] = useState('');
  const [existingBookings, setExistingBookings] = useState<ExistingBooking[]>([]);
  const [dateConflict, setDateConflict] = useState(false);
  const [durationError, setDurationError] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState<{
    billboardTitle: string;
    startDate: string;
    endDate: string;
    totalPrice: number;
  } | null>(null);

  // Image attachments - stores private bucket paths (not public URLs)
  const [designPaths, setDesignPaths] = useState<string[]>([]);
  const [designPreviews, setDesignPreviews] = useState<{ path: string; url: string }[]>([]);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const startDate = dateRange?.from;
  const endDate = dateRange?.to;

  useEffect(() => {
    if (open && !user) {
      toast.error('Debes iniciar sesión para reservar');
      onOpenChange(false);
      navigate('/auth');
    }
  }, [open, user, navigate, onOpenChange]);

  useEffect(() => {
    if (open) {
      setDateRange(undefined);
      setMessage('');
      setDesignPaths([]);
      setDesignPreviews([]);
      setBookingSuccess(null);
      setPendingPayment(null);
      if (!isDigital) {
        fetchExistingBookings();
      } else {
        setExistingBookings([]);
      }
    }
  }, [open, billboard.id, minAdvanceBookingDays, minCampaignDays, isDigital]);

  useEffect(() => {
    if (startDate && endDate) {
      const campaignDays = differenceInDays(endDate, startDate);
      setDurationError(minCampaignDays > 0 && campaignDays < minCampaignDays);
      
      if (existingBookings.length > 0) {
        const hasConflict = existingBookings.some((booking) => {
          if (booking.status !== 'approved') return false;
          const bookingStart = parseISO(booking.start_date);
          const bookingEnd = parseISO(booking.end_date);
          return areIntervalsOverlapping(
            { start: startDate, end: endDate },
            { start: bookingStart, end: bookingEnd }
          );
        });
        setDateConflict(hasConflict);
      } else {
        setDateConflict(false);
      }
    } else {
      setDateConflict(false);
      setDurationError(false);
    }
  }, [startDate, endDate, existingBookings, minCampaignDays]);

  const fetchExistingBookings = async () => {
    const { data } = await supabase
      .from('bookings')
      .select('id, start_date, end_date, status')
      .eq('billboard_id', billboard.id)
      .in('status', ['approved']);
    
    if (data) setExistingBookings(data);
  };

  const isDateBooked = (date: Date): 'booked' | null => {
    for (const booking of existingBookings) {
      if (booking.status !== 'approved') continue;
      const start = parseISO(booking.start_date);
      const end = parseISO(booking.end_date);
      if (isWithinInterval(date, { start, end })) {
        return 'booked';
      }
    }
    return null;
  };
  
  const isDateTooSoon = (date: Date): boolean => {
    return isBefore(date, earliestStartDate);
  };

  const campaignDays = startDate && endDate ? differenceInDays(endDate, startDate) : 0;
  const monthsEquivalent = campaignDays > 0 ? Math.round((campaignDays / 30) * 100) / 100 : 0;
  const totalPrice = Math.round(monthsEquivalent * Number(billboard.price_per_month) * 100) / 100;

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !user) return;

    const remainingSlots = 5 - designPaths.length;
    if (remainingSlots <= 0) {
      toast.error('Máximo 5 imágenes de diseño');
      return;
    }

    const filesToUpload = Array.from(files).slice(0, remainingSlots);
    setIsUploadingImage(true);

    try {
      for (const file of filesToUpload) {
        if (!file.type.startsWith('image/')) continue;
        if (file.size > 5 * 1024 * 1024) {
          toast.error(`${file.name}: Máximo 5MB`);
          continue;
        }

        const fileExt = file.name.split('.').pop();
        const storagePath = `${user.id}/${Date.now()}-${Math.random().toString(36).substr(2, 9)}.${fileExt}`;

        const { data, error } = await supabase.storage
          .from('campaign-designs')
          .upload(storagePath, file, { cacheControl: '3600', upsert: false });

        if (error) {
          console.error('Upload error:', error);
          continue;
        }

        // Create a signed URL for preview
        const { data: signedData } = await supabase.storage
          .from('campaign-designs')
          .createSignedUrl(data.path, 3600);

        if (signedData?.signedUrl) {
          setDesignPaths(prev => [...prev, data.path]);
          setDesignPreviews(prev => [...prev, { path: data.path, url: signedData.signedUrl }]);
        }
      }
    } catch (error) {
      console.error('Error uploading:', error);
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveImage = async (index: number) => {
    const pathToRemove = designPaths[index];
    if (!pathToRemove) return;
    // Delete from storage
    await supabase.storage.from('campaign-designs').remove([pathToRemove]);
    setDesignPaths(prev => prev.filter((_, i) => i !== index));
    setDesignPreviews(prev => prev.filter((_, i) => i !== index));
  };

  const [ownerPaysInApp, setOwnerPaysInApp] = useState(false);
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    supabase.from('profiles').select('stripe_charges_enabled').eq('user_id', billboard.owner_id).maybeSingle()
      .then(({ data }) => { if (!cancelled) setOwnerPaysInApp(!!(data as any)?.stripe_charges_enabled); });
    return () => { cancelled = true; };
  }, [open, billboard.owner_id]);

  const [pendingPayment, setPendingPayment] = useState<{ bookingData: any } | null>(null);

  const ownerAcceptsPayments = async (): Promise<boolean> => {
    const { data } = await supabase.from('profiles').select('stripe_charges_enabled').eq('user_id', billboard.owner_id).maybeSingle();
    return !!(data as any)?.stripe_charges_enabled;
  };

  const showSuccess = () => {
    if (!startDate || !endDate) return;
    setBookingSuccess({
      billboardTitle: billboard.title,
      startDate: format(startDate, 'd MMM yyyy', { locale: es }),
      endDate: format(endDate, 'd MMM yyyy', { locale: es }),
      totalPrice,
    });
  };

  const handlePaid = async () => {
    if (!pendingPayment) return;
    await finalizeBooking(pendingPayment.bookingData);
    setPendingPayment(null);
    showSuccess();
  };

  const handleCancelPayment = async () => {
    if (pendingPayment) {
      // la solicitud sin pago no debe llegar al propietario
      await supabase.from('bookings').delete().eq('id', pendingPayment.bookingData.id);
    }
    setPendingPayment(null);
  };

  const finalizeBooking = async (bookingData: any) => {
    if (!startDate || !endDate) return;
    // Auto-create conversation thread
    try {
      const { data: existingConv } = await supabase
        .from('conversations')
        .select('id')
        .eq('billboard_id', billboard.id)
        .eq('business_id', user?.id ?? '')
        .eq('owner_id', billboard.owner_id)
        .maybeSingle();

      let conversationId: string;

      if (existingConv) {
        conversationId = existingConv.id;
      } else {
        const { data: newConv, error: convError } = await supabase
          .from('conversations')
          .insert({
            billboard_id: billboard.id,
            business_id: user?.id ?? '',
            owner_id: billboard.owner_id,
          })
          .select('id')
          .single();

        if (convError) throw convError;
        conversationId = newConv.id;
      }

      // Insert system message with booking info (Airbnb-style)
      const formattedStartShort = format(startDate, "d MMM yyyy", { locale: es });
      const formattedEndShort = format(endDate, "d MMM yyyy", { locale: es });
      const systemContent = `__SYSTEM_BOOKING__${JSON.stringify({
        bookingId: bookingData.id,
        billboardTitle: billboard.title,
        startDate: formattedStartShort,
        endDate: formattedEndShort,
        totalPrice: totalPrice,
      })}`;
      
      await supabase.from('messages').insert({
        conversation_id: conversationId,
        sender_id: user?.id ?? '',
        content: systemContent,
      });

      // Send the user's message text
      await supabase.from('messages').insert({
        conversation_id: conversationId,
        sender_id: user?.id ?? '',
        content: message.trim(),
      });
    } catch (chatError) {
      console.error('Error creating conversation:', chatError);
    }

    // Send notification emails
    try {
      const { data: ownerProfile } = await supabase
        .from('profiles')
        .select('full_name, company_name')
        .eq('user_id', billboard.owner_id)
        .maybeSingle();
      
      const { data: businessProfile } = await supabase
        .from('profiles')
        .select('full_name, company_name')
        .eq('user_id', user?.id ?? '')
        .maybeSingle();

      const formattedStart = format(startDate, 'd MMM yyyy', { locale: es });
      const formattedEnd = format(endDate, 'd MMM yyyy', { locale: es });
      const businessName = businessProfile?.company_name || businessProfile?.full_name || 'Anunciante';

      // Email to owner: new booking request
      await supabase.functions.invoke('send-notification-email', {
        body: {
          type: 'booking_request',
          recipientName: ownerProfile?.full_name || 'Propietario',
          userId: billboard.owner_id,
          entityId: bookingData.id,
          data: {
            billboardTitle: billboard.title,
            businessName,
            startDate: formattedStart,
            endDate: formattedEnd,
            totalPrice: totalPrice,
            message: message.trim().slice(0, 200),
            bookingId: bookingData.id,
          }
        }
      });

      // Email to business: confirmation of request sent
      await supabase.functions.invoke('send-notification-email', {
        body: {
          type: 'booking_request_confirmation',
          recipientName: businessProfile?.full_name || 'Anunciante',
          userId: user?.id ?? '',
          entityId: bookingData.id,
          data: {
            billboardTitle: billboard.title,
            startDate: formattedStart,
            endDate: formattedEnd,
            totalPrice: totalPrice,
            bookingId: bookingData.id,
          }
        }
      });
    } catch (emailError) {
      console.error('Error sending notification email:', emailError);
    }

  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!startDate || !endDate) {
      toast.error('Selecciona fechas de inicio y fin');
      return;
    }

    if (endDate <= startDate) {
      toast.error('La fecha de fin debe ser posterior a la de inicio');
      return;
    }

    if (message.trim().length < 20) {
      toast.error('El mensaje al propietario debe tener al menos 20 caracteres');
      return;
    }

    if (!isDigital && dateConflict) {
      toast.error('Las fechas seleccionadas ya están reservadas');
      return;
    }
    
    if (durationError) {
      toast.error(`La duración mínima de la campaña es ${minCampaignDays} días`);
      return;
    }

    // Check if billboard is paused
    if (!billboard.is_available || billboard.pause_reason) {
      toast.error('Este espectacular no está disponible actualmente');
      return;
    }

    setIsLoading(true);

    try {
      const adDesignValue = designPaths.length > 0 
        ? JSON.stringify(designPaths) 
        : null;

      const { data: bookingData, error } = await supabase
        .from('bookings')
        .insert({
          billboard_id: billboard.id,
          business_id: user?.id ?? '',
          start_date: format(startDate, 'yyyy-MM-dd'),
          end_date: format(endDate, 'yyyy-MM-dd'),
          total_price: totalPrice,
          status: 'pending',
          notes: message.trim(),
          ad_design_url: adDesignValue,
        })
        .select()
        .single();

      if (error) throw error;

      const ownerPays = await ownerAcceptsPayments();
      if (ownerPays) {
        setPendingPayment({ bookingData });
        return;
      }

      await finalizeBooking(bookingData);
      const formattedStartDisplay = format(startDate, "d MMM yyyy", { locale: es });
      const formattedEndDisplay = format(endDate, "d MMM yyyy", { locale: es });
      setBookingSuccess({
        billboardTitle: billboard.title,
        startDate: formattedStartDisplay,
        endDate: formattedEndDisplay,
        totalPrice,
      });
    } catch (error: any) {
      console.error('Error creating booking:', error);
      toast.error(error.message || 'Error al crear la reserva');
    } finally {
      setIsLoading(false);
    }
  };

  const calendarModifiers = {
    booked: (date: Date) => !isDigital && isDateBooked(date) === 'booked',
    tooSoon: (date: Date) => isDateTooSoon(date) && !isDateBooked(date),
  };

  const calendarModifiersClassNames = {
    booked: 'bg-red-500/30 text-red-300',
    tooSoon: 'bg-gray-500/20 text-gray-400 line-through',
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="theme-light bg-card border-border text-foreground max-w-md max-h-[90vh] overflow-y-auto">
        {bookingSuccess ? (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl font-bold sr-only">Solicitud enviada</DialogTitle>
            </DialogHeader>
            <BookingSuccessScreen
              data={bookingSuccess}
              onClose={() => onOpenChange(false)}
            />
          </>
        ) : pendingPayment ? (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl font-bold">Pago de tu solicitud</DialogTitle>
            </DialogHeader>
            <PaymentStep bookingId={pendingPayment.bookingData.id} total={totalPrice} onPaid={handlePaid} onCancel={handleCancelPayment} />
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl font-bold">Solicitar Campaña</DialogTitle>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* ... keep existing code (form content from billboard info through submit buttons) */}
              {faceRows.length > 1 && mapboxToken && (
                <div className="mb-4 space-y-2">
                  <div>
                    <p className="text-white font-semibold text-sm">¿Qué cara quieres reservar?</p>
                    <p className="text-white/50 text-xs">La luz verde en el mapa muestra hacia dónde ve cada cara. Toca una para elegirla.</p>
                  </div>
                  <FaceSelector
                    latitude={Number(billboardProp.latitude)}
                    longitude={Number(billboardProp.longitude)}
                    mapboxToken={mapboxToken}
                    selectedId={faceId}
                    onSelect={setFaceId}
                    faces={faceRows.map((f: any, i: number) => ({
                      id: f.id, label: normalizeFaceLabel(f.face_label, i), facing: f.facing ?? null,
                      price: f.price_per_month, image_url: f.image_url, available: !!f.is_available,
                    }))}
                  />
                </div>
              )}

              <div className="bg-card rounded-xl p-4 mb-4">
                <p className="text-white/60 text-sm">Espectacular</p>
                <p className="text-white font-bold">{billboard.title}</p>
                <p className="text-primary font-bold mt-1">
                  ${billboard.price_per_month.toLocaleString()}/mes
                </p>
              </div>
              
              {(minCampaignDays > 0 || minAdvanceBookingDays > 0) && (
                <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 space-y-2">
                  <div className="flex items-center gap-2 text-blue-400 text-sm font-medium">
                    <Info className="w-4 h-4" />
                    Requisitos de reserva
                  </div>
                  <div className="grid grid-cols-2 gap-3 mt-2">
                    {minCampaignDays > 0 && (
                      <div className="flex items-center gap-2 text-white/70 text-sm">
                        <CalendarDays className="w-4 h-4 text-blue-400" />
                        <span>Mínimo <strong className="text-white">{minCampaignDays} días</strong></span>
                      </div>
                    )}
                    {minAdvanceBookingDays > 0 && (
                      <div className="flex items-center gap-2 text-white/70 text-sm">
                        <Clock className="w-4 h-4 text-blue-400" />
                        <span>Reservar con <strong className="text-white">{minAdvanceBookingDays} días</strong> de anticipación</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div>
                <Label className="mb-2 block">Selecciona rango de fechas</Label>
                <p className="text-white/50 text-xs mb-2">Haz clic en una fecha para establecer el inicio, luego en otra para el fin.</p>
                <div className="bg-card rounded-xl p-2 border border-white/10">
                  <Calendar
                    mode="range"
                    selected={dateRange}
                    onSelect={setDateRange}
                    disabled={(date) => date < earliestStartDate || (!isDigital && isDateBooked(date) === 'booked')}
                    modifiers={calendarModifiers}
                    modifiersClassNames={calendarModifiersClassNames}
                    locale={es}
                    numberOfMonths={1}
                    className="pointer-events-auto"
                  />
                </div>
                {startDate && endDate && (
                  <div className="mt-2 flex items-center gap-2 text-sm">
                    <span className="text-white/60">Desde</span>
                    <span className="text-white font-medium">{format(startDate, 'd MMM yyyy', { locale: es })}</span>
                    <span className="text-white/60">hasta</span>
                    <span className="text-white font-medium">{format(endDate, 'd MMM yyyy', { locale: es })}</span>
                    <span className="text-muted-foreground ml-auto">({campaignDays} días)</span>
                  </div>
                )}
              </div>

              {dateConflict && (
                <div className="flex items-center gap-2 bg-red-500/20 text-red-400 p-3 rounded-lg">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span className="text-sm">Las fechas seleccionadas ya están reservadas</span>
                </div>
              )}
              
              {durationError && !dateConflict && (
                <div className="flex items-center gap-2 bg-orange-500/20 text-orange-400 p-3 rounded-lg">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span className="text-sm">La duración mínima de la campaña es {minCampaignDays} días</span>
                </div>
              )}

              <div>
                <Label htmlFor="message" className="flex items-center gap-1">
                  Mensaje al propietario <span className="text-red-400">*</span>
                </Label>
                <Textarea
                  id="message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="bg-card border-white/10 mt-1"
                  placeholder="Cuéntale al propietario sobre tu marca, qué quieres anunciar y cualquier detalle importante..."
                  rows={4}
                  maxLength={1000}
                />
                <p className={cn(
                  "text-xs mt-1",
                  message.trim().length < 20 ? "text-orange-400" : "text-muted-foreground"
                )}>
                  {message.trim().length}/1000 caracteres (mínimo 20)
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label className="text-sm flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-primary" />
                    Sube tu diseño
                  </Label>
                  <span className="text-xs text-muted-foreground">Opcional · Máx 5</span>
                </div>
                
                {designPreviews.length > 0 && (
                  <div className="space-y-1.5 mb-2">
                    {designPreviews.map((item, index) => {
                      const fileName = decodeURIComponent(item.path.split('/').pop() || `imagen-${index + 1}.png`).replace(/^\d+-[a-z0-9]+\./, '');
                      return (
                        <div key={item.path} className="flex items-center gap-2 bg-card rounded-lg px-3 py-2 border border-white/10">
                          <img src={item.url} alt={fileName} className="w-8 h-8 rounded object-cover shrink-0" />
                          <span className="text-white text-xs truncate flex-1">{fileName}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(index)}
                            className="text-muted-foreground hover:text-red-400 transition-colors shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {designPaths.length < 5 && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingImage}
                    className="inline-flex items-center gap-2 px-3 py-1.5 text-xs border border-dashed border-white/20 rounded-lg hover:border-primary/50 text-white/60 hover:text-white transition-colors"
                  >
                    {isUploadingImage ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ImageIcon className="w-3.5 h-3.5" />
                    )}
                    {isUploadingImage ? 'Subiendo...' : 'Adjuntar imagen'}
                  </button>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageUpload}
                  className="hidden"
                  multiple
                />
              </div>

              <div className="bg-primary/10 rounded-xl p-4">
                <div className="space-y-1 text-sm text-white/70 mb-2">
                  <div className="flex justify-between">
                    <span>Duración</span>
                    <span className="text-white">{campaignDays} días ({monthsEquivalent} {monthsEquivalent === 1 ? "mes" : "meses"})</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tarifa mensual</span>
                    <span className="text-white">${billboard.price_per_month.toLocaleString()}</span>
                  </div>
                </div>
                <div className="flex justify-between text-white font-bold text-lg pt-2 border-t border-white/10">
                  <span>Total estimado</span>
                  <span className="text-primary">${totalPrice.toLocaleString()} MXN</span>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  className="flex-1 border-white/20 text-white hover:bg-white/10"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={isLoading || dateConflict || durationError || message.trim().length < 20 || !startDate || !endDate || isUploadingImage}
                  className="flex-1 bg-primary text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
                >
                  {isLoading ? 'Un momento...' : ownerPaysInApp ? 'Continuar al pago' : 'Enviar Solicitud'}
                </Button>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default BookingDialog;
