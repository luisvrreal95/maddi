import EvidenceTodoBanner from '@/components/booking/EvidenceTodoBanner';
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from '@/lib/router-compat';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
import { Billboard } from '@/hooks/useBillboards';
import OwnerDashboardHeader from '@/components/navigation/OwnerDashboardHeader';
import AddPropertyDialog from '@/components/owner/AddPropertyDialog';
import AnalyticsDashboard from '@/components/owner/AnalyticsDashboard';
import OwnerStatsTab from '@/components/owner/OwnerStatsTab';
import OwnerPaymentsTab from '@/components/owner/OwnerPaymentsTab';
import BookingManagement from '@/components/dashboard/BookingManagement';
import BillboardSelector from '@/components/owner/BillboardSelector';
import TrafficAnalytics from '@/components/owner/TrafficAnalytics';
import RecommendedActions from '@/components/owner/RecommendedActions';
import OwnerHome from '@/components/owner/OwnerHome';
import OwnerCalendar from '@/components/owner/OwnerCalendar';
import OwnerPropertiesTab from '@/components/owner/OwnerPropertiesTab';
import { INEGIInsights } from '@/components/billboard/INEGIInsights';
import MobileNavBar from '@/components/navigation/MobileNavBar';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

type TabType = 'inicio' | 'propiedades' | 'dashboard' | 'calendario' | 'mensajes' | 'stats' | 'reservas' | 'pagos';
type ViewMode = 'grid' | 'list';

const OwnerDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, userRole, isLoading: authLoading } = useAuth();
  const [billboards, setBillboards] = useState<Billboard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingBillboard, setEditingBillboard] = useState<Billboard | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('inicio');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [billboardToDelete, setBillboardToDelete] = useState<Billboard | null>(null);
  const [pauseDialogOpen, setPauseDialogOpen] = useState(false);
  const [billboardToPause, setBillboardToPause] = useState<Billboard | null>(null);
  const [selectedBillboard, setSelectedBillboard] = useState<Billboard | null>(null);
  
  // Property filters
  const [filterCity, setFilterCity] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Auto-select first billboard when billboards load, and sync selectedBillboard data
  useEffect(() => {
    if (billboards.length > 0 && !selectedBillboard) {
      setSelectedBillboard(billboards[0] ?? null);
    } else if (selectedBillboard) {
      // Re-sync selectedBillboard with latest data from fetched billboards
      const updated = billboards.find(b => b.id === selectedBillboard.id);
      if (updated) setSelectedBillboard(updated);
    }
  }, [billboards]);

  // Handle tab from URL params
  useEffect(() => {
    const tab = searchParams.get('tab') as TabType | null;
    if (tab && ['inicio', 'propiedades', 'dashboard', 'calendario', 'mensajes', 'stats', 'reservas', 'pagos'].includes(tab)) {
      setActiveTab(tab);
    }
    // Handle billboard selection from URL
    const billboardId = searchParams.get('billboard');
    if (billboardId && billboards.length > 0) {
      const billboard = billboards.find(b => b.id === billboardId);
      if (billboard) {
        setSelectedBillboard(billboard);
      }
    }
    // Handle booking selection from URL (e.g. from messages "Ver solicitud")
    const bookingId = searchParams.get('booking');
    if (bookingId && tab === 'reservas') {
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('select-booking', { detail: bookingId }));
      }, 500);
    }
  }, [searchParams, billboards]);

  const openBookingEvidence = (bookingId: string) => {
    setActiveTab('reservas');
    setSearchParams({ tab: 'reservas', booking: bookingId });
  };

  const handleTabChange = (tab: string) => {
    setActiveTab(tab as TabType);
    setSearchParams({ tab });
  };

  useEffect(() => {
    if (!authLoading && (!user || userRole !== 'owner')) {
      toast.error('Acceso denegado. Solo propietarios pueden acceder.');
      navigate('/');
    }
  }, [user, userRole, authLoading, navigate]);

  useEffect(() => {
    if (user) {
      fetchBillboards();
    }
  }, [user]);

  const fetchBillboards = async () => {
    try {
      const { data, error } = await supabase
        .from('billboards')
        .select('*')
        .eq('owner_id', user?.id ?? '')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setBillboards(data || []);
    } catch (error) {
      console.error('Error fetching billboards:', error);
      toast.error('Error al cargar propiedades');
    } finally {
      setIsLoading(false);
    }
  };

  // Get unique cities for filter
  const cities = useMemo(() => {
    const uniqueCities = [...new Set(billboards.map(b => b.city))];
    return uniqueCities.sort();
  }, [billboards]);

  // Reservas aprobadas (próximos 90 días) y solicitudes pendientes de mis caras
  const [currentBookings, setCurrentBookings] = useState<{ billboard_id: string; start_date: string; end_date: string }[]>([]);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const ids = billboards.map(b => b.id);
    if (ids.length === 0) { setCurrentBookings([]); setPendingCount(0); return; }
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const limit = new Date(today.getTime() + 90 * 86400000);
    (async () => {
      const [{ data: approved }, { count }] = await Promise.all([
        supabase.from('bookings').select('billboard_id, start_date, end_date').in('billboard_id', ids).eq('status', 'approved')
          .gte('end_date', today.toISOString()).lte('start_date', limit.toISOString()),
        supabase.from('bookings').select('id', { count: 'exact', head: true }).in('billboard_id', ids).eq('status', 'pending'),
      ]);
      setCurrentBookings(approved || []);
      setPendingCount(count || 0);
    })();
  }, [billboards]);

  const handleBillboardSaved = () => {
    fetchBillboards();
    setShowAddDialog(false);
    setEditingBillboard(null);
  };

  const handleEditBillboard = (billboard: Billboard) => {
    setEditingBillboard(billboard);
    setShowAddDialog(true);
  };

  const handleDeleteClick = (billboard: Billboard) => {
    setBillboardToDelete(billboard);
    setDeleteDialogOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!billboardToDelete) return;
    
    try {
      // Delete storage images
      if (billboardToDelete.image_urls?.length) {
        for (const url of billboardToDelete.image_urls) {
          const path = url.split('/billboard-images/')[1];
          if (path) await supabase.storage.from('billboard-images').remove([path]);
        }
      }
      
      const { error } = await supabase
        .from('billboards')
        .delete()
        .eq('id', billboardToDelete.id);
      
      if (error) throw error;
      
      toast.success('Espectacular eliminado correctamente');
      if (selectedBillboard?.id === billboardToDelete.id) setSelectedBillboard(null);
      fetchBillboards();
    } catch (error) {
      console.error('Error deleting billboard:', error);
      toast.error('Error al eliminar el espectacular');
    } finally {
      setDeleteDialogOpen(false);
      setBillboardToDelete(null);
    }
  };

  const handlePauseClick = (billboard: Billboard) => {
    setBillboardToPause(billboard);
    setPauseDialogOpen(true);
  };

  const handleConfirmPause = async () => {
    if (!billboardToPause) return;
    
    const isPausedByOwner = !billboardToPause.is_available && billboardToPause.pause_reason === 'owner';
    
    try {
      const { error } = await supabase
        .from('billboards')
        .update({
          is_available: isPausedByOwner ? true : false,
          pause_reason: isPausedByOwner ? null : 'owner',
        })
        .eq('id', billboardToPause.id);
      
      if (error) throw error;
      
      toast.success(isPausedByOwner ? 'Espectacular reactivado' : 'Espectacular pausado');
      fetchBillboards();
    } catch (error) {
      console.error('Error toggling pause:', error);
      toast.error('Error al cambiar el estado');
    } finally {
      setPauseDialogOpen(false);
      setBillboardToPause(null);
    }
  };

  const handlePropertyClick = (billboard: Billboard) => {
    setSelectedBillboard(billboard);
    setSearchParams({ tab: 'dashboard', billboard: billboard.id });
    setActiveTab('dashboard');
  };

  const userName = user?.email?.split('@')[0] || 'Usuario';
  const displayName = userName.charAt(0).toUpperCase() + userName.slice(1);

  if (authLoading || !user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-white">Cargando...</div>
      </div>
    );
  }

  return (
    <div className="theme-light min-h-screen bg-background flex flex-col">
      <OwnerDashboardHeader activeTab={activeTab} onTabChange={handleTabChange} />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-4 md:px-6 md:py-8 pb-24 md:pb-8">
        {activeTab === 'inicio' && (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 md:mb-8">
              <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold text-white">
                Bienvenido, {displayName}
              </h1>
              <Button
                onClick={() => navigate('/owner/add-property')}
                className="bg-primary hover:bg-primary-hover text-background font-medium flex items-center gap-2 w-full sm:w-auto justify-center"
              >
                <Plus className="w-4 h-4" />
                Agregar espectacular
              </Button>
            </div>
            <EvidenceTodoBanner role="owner" onOpen={openBookingEvidence} />
            <OwnerHome billboards={billboards} userId={user?.id || ''} />
          </>
        )}

        {activeTab === 'propiedades' && (
          <>
          <EvidenceTodoBanner role="owner" onOpen={openBookingEvidence} />
          <OwnerPropertiesTab
            billboards={billboards}
            bookings={currentBookings}
            pendingCount={pendingCount}
            isLoading={isLoading}
            displayName={displayName}
            userId={user?.id || ''}
            onAdd={() => navigate('/owner/add-property')}
            onOpenFace={handlePropertyClick}
            onEdit={handleEditBillboard}
            onPause={handlePauseClick}
            onDelete={handleDeleteClick}
            onCalendar={(b) => { setSelectedBillboard(b); handleTabChange('calendario'); }}
            onGoReservas={() => handleTabChange('reservas')}
            onRefresh={fetchBillboards}
            onBulkPause={async (ids) => {
              const { error } = await supabase.from('billboards').update({ is_available: false, pause_reason: 'owner' }).in('id', ids);
              if (error) toast.error('No se pudieron pausar'); else { toast.success(`${ids.length} pausada(s)`); fetchBillboards(); }
            }}
          />
          </>
        )}

        {activeTab === 'calendario' && (
          <>
            <div className="mb-8">
              <h1 className="text-3xl md:text-4xl font-bold text-white">Calendario</h1>
              <p className="text-white/60 mt-2">Gestiona precios y disponibilidad de tus propiedades</p>
            </div>
            <OwnerCalendar 
              billboards={billboards} 
              userId={user?.id || ''} 
              onBillboardsRefresh={fetchBillboards}
              onNavigateToBooking={(bookingId) => {
                setActiveTab('reservas');
                // Small delay to allow tab change, then trigger booking selection
                setTimeout(() => {
                  window.dispatchEvent(new CustomEvent('select-booking', { detail: bookingId }));
                }, 100);
              }}
            />
          </>
        )}

        {activeTab === 'dashboard' && (
          <>
            <div className="mb-6">
              <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">Dashboard del Espectacular</h1>
              <p className="text-white/60 mb-1">Perfil y características del entorno del espectacular.</p>
              <p className="text-muted-foreground text-sm mb-6">
                📍 Datos estimados basados en tráfico (TomTom) y actividad económica (INEGI DENUE). No representan ingresos reales.
              </p>
              
              {/* Billboard Selector */}
              {billboards.length > 0 && (
                <BillboardSelector
                  billboards={billboards}
                  selectedId={selectedBillboard?.id || null}
                  onSelect={setSelectedBillboard}
                />
              )}
            </div>
            
            {selectedBillboard ? (
              <div className="space-y-8">
                {/* Traffic Analytics */}
                <TrafficAnalytics billboard={selectedBillboard} />
                
                {/* Recommended Actions - Context-focused */}
                <RecommendedActions billboards={[selectedBillboard]} userId={user?.id || ''} />
                
                {/* INEGI Insights */}
                <INEGIInsights billboard={{
                  id: selectedBillboard.id,
                  latitude: selectedBillboard.latitude,
                  longitude: selectedBillboard.longitude
                }} />
                
                {/* CTA to Statistics */}
                <div className="bg-gradient-to-r from-primary/10 to-transparent border border-primary/20 rounded-xl p-6 flex items-center justify-between">
                  <div>
                    <h3 className="text-white font-semibold text-lg">¿Quieres ver resultados reales?</h3>
                    <p className="text-white/60 text-sm mt-1">Revisa ingresos, contactos y reservas de este espectacular</p>
                  </div>
                  <Button
                    onClick={() => handleTabChange('stats')}
                    className="bg-primary hover:bg-primary-hover text-background font-medium"
                  >
                    Ver rendimiento
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-center py-16">
                <h2 className="text-white text-xl font-medium mb-2">Sin espectacular seleccionado</h2>
                <p className="text-white/60">Selecciona un espectacular arriba o agrega uno nuevo para ver su dashboard.</p>
              </div>
            )}
          </>
        )}

        {activeTab === 'stats' && (
          <>
            <div className="mb-8">
              <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">Estadísticas</h1>
              <p className="text-white/60 mb-1">Resultados e ingresos generados por tus espectaculares.</p>
              <p className="text-muted-foreground text-sm">Para ver cobros y depósitos, ve a la pestaña <button onClick={() => handleTabChange('pagos')} className="underline text-white">Pagos</button>.</p>
            </div>
            <OwnerStatsTab billboards={billboards} userId={user?.id || ''} />
          </>
        )}

        {activeTab === 'pagos' && <OwnerPaymentsTab billboards={billboards} userId={user?.id || ''} />}

        {activeTab === 'reservas' && (
          <>
            <div className="mb-4 md:mb-8"><h1 className="text-2xl md:text-3xl lg:text-4xl font-bold text-white">Gestión de Reservas</h1></div>
            <BookingManagement />
          </>
        )}
      </main>

      <footer className="bg-card py-4 border-t border-white/10">
        <p className="text-center text-muted-foreground text-sm">© 2025 Maddi.</p>
      </footer>

      <AddPropertyDialog open={showAddDialog} onOpenChange={(open) => { setShowAddDialog(open); if (!open) setEditingBillboard(null); }} billboard={editingBillboard} onSave={handleBillboardSaved} />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="bg-card border-white/10">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">¿Eliminar espectacular?</AlertDialogTitle>
            <AlertDialogDescription className="text-white/60">
              Esta acción no se puede deshacer. Se eliminará permanentemente "{billboardToDelete?.title}" junto con todas sus reservas, datos de tráfico, conversaciones y demás información asociada.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-muted border-white/10 text-white hover:bg-secondary">Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDelete} className="bg-red-600 hover:bg-red-700 text-white">Eliminar permanentemente</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={pauseDialogOpen} onOpenChange={setPauseDialogOpen}>
        <AlertDialogContent className="bg-card border-white/10">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">
              {billboardToPause && !billboardToPause.is_available && billboardToPause.pause_reason === 'owner'
                ? '¿Reactivar espectacular?'
                : '¿Pausar espectacular?'}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-white/60">
              {billboardToPause && !billboardToPause.is_available && billboardToPause.pause_reason === 'owner'
                ? `"${billboardToPause?.title}" volverá a ser visible para negocios y marcas en las búsquedas.`
                : `"${billboardToPause?.title}" dejará de aparecer en búsquedas y no será visible para negocios ni marcas mientras esté pausado.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-muted border-white/10 text-white hover:bg-secondary">Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmPause} className="bg-orange-600 hover:bg-orange-700 text-white">
              {billboardToPause && !billboardToPause.is_available && billboardToPause.pause_reason === 'owner' ? 'Reactivar' : 'Pausar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <MobileNavBar />
    </div>
  );
};

export default OwnerDashboard;
