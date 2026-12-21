import EvidenceTodoBanner from '@/components/booking/EvidenceTodoBanner';
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from '@/lib/router-compat';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { parseDateOnlyStart, parseDateOnlyEnd, getTodayStart } from '@/lib/dateUtils';
import BusinessHeader from '@/components/navigation/BusinessHeader';
import EmptyCampaigns from '@/components/campaigns/EmptyCampaigns';
import CampaignCard from '@/components/campaigns/CampaignCard';
import CampaignDetail from '@/components/campaigns/CampaignDetail';
import { Button } from '@/components/ui/button';
import MobileNavBar from '@/components/navigation/MobileNavBar';

type StatusFilter = 'all' | 'scheduled' | 'pending' | 'finished';

interface Booking {
  id: string;
  billboard_id: string;
  start_date: string;
  end_date: string;
  total_price: number;
  status: string;
  notes: string | null;
  ad_design_url: string | null;
  created_at: string;
  billboard?: {
    title: string;
    address: string;
    city: string;
    image_url: string | null;
    daily_impressions: number | null;
  } | undefined;
}

const BusinessDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, userRole, isLoading: authLoading } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(
    searchParams.get('booking') || null
  );
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  // Abrir la campaña indicada en ?booking= (p. ej. desde la campana o un correo)
  const bookingParam = searchParams.get('booking');
  useEffect(() => {
    if (bookingParam) setSelectedBookingId(bookingParam);
  }, [bookingParam]);

  useEffect(() => {
    if (!authLoading && (!user || userRole !== 'business')) {
      toast.error('Acceso denegado. Solo negocios pueden acceder.');
      navigate('/');
    }
  }, [user, userRole, authLoading, navigate]);

  useEffect(() => {
    if (user) {
      fetchBookings();

      const channel = supabase
        .channel(`business-bookings-${user.id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'bookings',
            filter: `business_id=eq.${user.id}`,
          },
          () => fetchBookings()
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
    return undefined;
  }, [user]);

  const fetchBookings = async () => {
    try {
      const { data: bookingsData, error } = await supabase
        .from('bookings')
        .select('*')
        .eq('business_id', user?.id ?? '')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const enrichedBookings = await Promise.all(
        (bookingsData || []).map(async (booking) => {
          const { data: billboard } = await supabase
            .from('billboards')
            .select('title, address, city, image_url, daily_impressions')
            .eq('id', booking.billboard_id)
            .maybeSingle();

          return { ...booking, billboard: billboard || undefined };
        })
      );

      setBookings(enrichedBookings);
    } catch (error) {
      console.error('Error fetching bookings:', error);
      toast.error('Error al cargar reservas');
    } finally {
      setIsLoading(false);
    }
  };

  // Categorize campaigns
  const categorized = useMemo(() => {
    const now = getTodayStart();
    const active: Booking[] = [];
    const scheduled: Booking[] = [];
    const pending: Booking[] = [];
    const cancelled: Booking[] = [];
    const rejected: Booking[] = [];
    const finished: Booking[] = [];

    bookings.forEach(booking => {
      const start = parseDateOnlyStart(booking.start_date);
      const end = parseDateOnlyEnd(booking.end_date);

      if (booking.status === 'pending') {
        pending.push(booking);
      } else if (booking.status === 'cancelled') {
        cancelled.push(booking);
      } else if (booking.status === 'rejected') {
        rejected.push(booking);
      } else if (booking.status === 'approved') {
        if (start <= now && end >= now) {
          active.push(booking);
        } else if (start > now) {
          scheduled.push(booking);
        } else {
          finished.push(booking);
        }
      }
    });

    return { active, scheduled, pending, cancelled, rejected, finished };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    switch (statusFilter) {
      case 'scheduled': return [...categorized.active, ...categorized.scheduled];
      case 'pending': return categorized.pending;
      case 'finished': return [...categorized.finished, ...categorized.cancelled, ...categorized.rejected];
      case 'all':
      default:
        return bookings;
    }
  }, [statusFilter, categorized, bookings]);

  const selectedBooking = bookings.find(b => b.id === selectedBookingId);

  const handleCancelBooking = async (bookingId: string) => {
    const booking = bookings.find(b => b.id === bookingId);
    if (!booking) return;

    try {
      if ((booking as any).stripe_payment_intent_id) {
        // con pago en Maddi: el servidor libera la tarjeta (no se cobra nada)
        const { data: res, error: fnErr } = await supabase.functions.invoke('stripe-booking-action', { body: { booking_id: bookingId, action: 'cancel' } });
        if (fnErr || (res as any)?.error) throw new Error((res as any)?.error || fnErr?.message || 'Error al cancelar');
      } else {
        const { error } = await supabase
          .from('bookings')
          .update({ status: 'cancelled' })
          .eq('id', bookingId);
        if (error) throw error;
      }

      // Notify owner
      const { data: billboardData } = await supabase
        .from('billboards')
        .select('owner_id, title')
        .eq('id', booking.billboard_id)
        .single();

      if (billboardData) {
        await supabase.from('notifications').insert({
          user_id: billboardData.owner_id,
          title: 'Solicitud cancelada',
          message: `El negocio canceló su solicitud para "${billboardData.title}"`,
          type: 'booking_cancelled',
          related_booking_id: bookingId,
          related_billboard_id: booking.billboard_id,
        });
      }

      toast.success((booking as any).stripe_payment_intent_id ? 'Solicitud cancelada · tu tarjeta fue liberada, no se cobró nada' : 'Solicitud cancelada exitosamente');
      fetchBookings();
    } catch (error) {
      console.error('Error cancelling booking:', error);
      toast.error('Error al cancelar la solicitud');
    }
  };

  const filters: { id: StatusFilter; label: string; count: number; show: boolean }[] = [
    { id: 'all', label: 'Todas', count: bookings.length, show: true },
    { id: 'pending', label: 'Pendientes', count: categorized.pending.length, show: categorized.pending.length > 0 },
    { id: 'scheduled', label: 'Activas y próximas', count: categorized.active.length + categorized.scheduled.length, show: true },
    { id: 'finished', label: 'Historial', count: categorized.finished.length + categorized.cancelled.length + categorized.rejected.length, show: true },
  ];

  if (authLoading || !user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-foreground">Cargando...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <BusinessHeader title="Mis Campañas" />

      <main className="p-6 pb-24 md:pb-6 max-w-3xl mx-auto">
        {isLoading ? (
          <div className="text-muted-foreground text-center py-12">Cargando campañas...</div>
        ) : selectedBooking ? (
          <CampaignDetail 
            booking={selectedBooking} 
            onBack={() => { setSelectedBookingId(null); if (searchParams.get('booking')) setSearchParams({}, { replace: true }); }}
            onRefresh={fetchBookings}
          />
        ) : bookings.length === 0 ? (
          <EmptyCampaigns />
        ) : (
          <div className="space-y-6">
            <EvidenceTodoBanner role="business" onOpen={(id) => setSelectedBookingId(id)} />
            {/* Status Filters */}
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
              {filters.filter(f => f.show).map((f) => (
                <Button
                  key={f.id}
                  variant={statusFilter === f.id ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setStatusFilter(f.id)}
                  className="whitespace-nowrap gap-1.5"
                >
                  {f.label}
                  {f.count > 0 && (
                    <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                      statusFilter === f.id
                        ? 'bg-primary-foreground/20 text-primary-foreground'
                        : 'bg-muted text-muted-foreground'
                    }`}>
                      {f.count}
                    </span>
                  )}
                </Button>
              ))}
            </div>

            {/* Campaign List */}
            {filteredBookings.length > 0 ? (
              <div className="space-y-3">
                {filteredBookings.map(booking => (
                  <CampaignCard
                    key={booking.id}
                    booking={booking}
                    onSelect={setSelectedBookingId}
                    isActive={categorized.active.some(a => a.id === booking.id)}
                    onCancel={booking.status === 'pending' ? handleCancelBooking : undefined}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                No hay campañas con este filtro
              </div>
            )}
          </div>
        )}
      </main>
      <MobileNavBar />
    </div>
  );
};

export default BusinessDashboard;
