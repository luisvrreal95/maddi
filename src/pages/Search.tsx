import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useSearchParams, Link, useNavigate } from '@/lib/router-compat';
import { ArrowLeft, MapPin, List, Map, BarChart2, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { MapLayers, POICategories } from '@/components/search/SearchFilters';
import FiltersDialog from '@/components/search/FiltersDialog';
import SearchMap, { SearchMapRef } from '@/components/search/SearchMap';
import SearchResultCard from '@/components/search/SearchResultCard';
import LocationAutocomplete, { SelectedLocation } from '@/components/search/LocationAutocomplete';
import BookingDialog from '@/components/booking/BookingDialog';
import ComparisonPanel from '@/components/search/ComparisonPanel';
import BusinessHeader from '@/components/navigation/BusinessHeader';
import MobileSearchView from '@/components/search/MobileSearchView';
import MobileNavBar from '@/components/navigation/MobileNavBar';
import { supabase } from '@/integrations/supabase/client';
import { logAPIUsage } from '@/lib/apiUsageLogger';
import { useBillboards, Billboard } from '@/hooks/useBillboards';
import { useBillboardReviewStats } from '@/hooks/useReviews';
import { useAuth } from '@/hooks/useAuth';
import { useIsMobile } from '@/hooks/use-mobile';
import { toast } from 'sonner';
import { useMapboxToken } from '@/contexts/MapboxTokenContext';
import { structureKey, normalizeFaceLabel } from '@/lib/billboardFaces';

// INEGI data type for cards
interface INEGICardData {
  socioeconomicLevel?: string | undefined;
  nearbyBusinessesCount?: number | undefined;
}

// Property type used in map components
interface MapProperty {
  id: string;
  name: string;
  address: string;
  price: string;
  viewsPerDay: string;
  pointsOfInterest: string;
  pointsOfInterestArray: string[] | null;
  peakHours: string;
  size: string;
  status: string;
  availability: string;
  lat: number;
  lng: number;
  imageUrl: string | null;
  imageUrls: string[] | null;
  owner?: {
    full_name: string;
    company_name: string | null;
    phone: string | null;
    avatar_url: string | null;
  } | undefined;
  averageRating?: number | undefined;
  totalReviews?: number | undefined;
  groupKey?: string | undefined;
  faceLabel?: string | undefined;
  facing?: string | null | undefined;
  /** Otras caras de la misma estructura (ya filtradas por disponibilidad/filtros) */
  siblings?: MapProperty[] | undefined;
}

function getPeakHours(illumination: string | null | undefined): string {
  const il = (illumination || '').toLowerCase();
  if (il === 'ninguna' || il === 'sin_iluminacion' || il === 'no_iluminado') return '6am-6pm';
  if (il === 'digital' || il === 'led') return '6am-10pm';
  if (il.includes('lampara') || il.includes('iluminado')) return '7am-9pm';
  return 'N/A';
}

// Transform billboard to property format for existing components
const transformBillboardToProperty = (billboard: Billboard, reviewStats?: { averageRating: number; totalReviews: number }): MapProperty => ({
  id: billboard.id,
  name: billboard.title,
  address: `${billboard.address}, ${billboard.city}, ${billboard.state}`,
  price: `$${billboard.price_per_month.toLocaleString()}`,
  viewsPerDay: billboard.daily_impressions ? `+${billboard.daily_impressions.toLocaleString()}` : 'N/A',
  pointsOfInterest: billboard.points_of_interest?.length ? `+${billboard.points_of_interest.length}` : 'N/A',
  pointsOfInterestArray: billboard.points_of_interest || null,
  peakHours: getPeakHours(billboard.illumination),
  size: `${billboard.width_m}m x ${billboard.height_m}m`,
  status: billboard.illumination !== 'ninguna' ? 'Alto' : 'Medio',
  availability: 'Inmediata',
  lat: Number(billboard.latitude),
  lng: Number(billboard.longitude),
  imageUrl: billboard.image_url || (billboard.image_urls?.[0]) || null,
  imageUrls: billboard.image_urls || (billboard.image_url ? [billboard.image_url] : null),
  owner: billboard.owner,
  averageRating: reviewStats?.averageRating || 0,
  totalReviews: reviewStats?.totalReviews || 0,
  groupKey: structureKey(billboard),
  facing: billboard.facing ?? null,
});

const SearchPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, userRole } = useAuth();
  const isMobile = useIsMobile();
  const location = searchParams.get('location') || 'Mexicali, B.C.';
  const mapRef = useRef<SearchMapRef>(null);
  const listRef = useRef<HTMLDivElement>(null);
  
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'split' | 'list' | 'map'>(() => {
    if (typeof window === 'undefined') return 'split';
    const saved = localStorage.getItem('maddi_search_view_mode');
    return saved === 'list' || saved === 'map' || saved === 'split' ? saved : 'split';
  });

  // Persist view mode preference
  useEffect(() => {
    localStorage.setItem('maddi_search_view_mode', viewMode);
  }, [viewMode]);
  const [searchQuery, setSearchQuery] = useState(location);
  const [confirmedLocation, setConfirmedLocation] = useState(location);
  // Initialize selectedLocationData from URL lat/lng params (e.g., from homepage hero search)
  const [selectedLocationData, setSelectedLocationData] = useState<SelectedLocation | null>(() => {
    const lat = searchParams.get('lat');
    const lng = searchParams.get('lng');
    if (lat && lng) {
      const latNum = parseFloat(lat);
      const lngNum = parseFloat(lng);
      if (!isNaN(latNum) && !isNaN(lngNum)) {
        return {
          placeName: location,
          center: [lngNum, latNum] as [number, number],
          placeType: 'poi',
        };
      }
    }
    return null;
  });
  const { token: mapboxToken, isLoading: isLoadingToken } = useMapboxToken();
  
  // Restore filters from URL params
  const [filters, setFilters] = useState<Record<string, any>>(() => {
    const f: Record<string, any> = {};
    const filtersParam = searchParams.get('filters');
    if (filtersParam) {
      try { return JSON.parse(filtersParam); } catch {}
    }
    return f;
  });
  const [dateFilter, setDateFilter] = useState<{ from: string; to: string } | undefined>(() => {
    const df = searchParams.get('dateFrom');
    const dt = searchParams.get('dateTo');
    if (df && dt) return { from: df, to: dt };
    return undefined;
  });
  const [unavailableBillboardIds, setUnavailableBillboardIds] = useState<Set<string>>(new Set());
  
  // Compare mode state
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showComparison, setShowComparison] = useState(false);
  const isCompareMode = compareIds.length > 0;
  
  // Map layers state
  const [mapLayers, setMapLayers] = useState<MapLayers>({
    traffic: false,
    trafficHistory: false,
    incidents: false,
    pois: false,
    flow: false,
  });
  
  const [poiCategories, setPoiCategories] = useState<POICategories>({
    restaurants: true,
    shopping: true,
    gasStations: true,
    entertainment: true,
  });
  
  const [trafficHour, setTrafficHour] = useState(8);
  const [isLoadingLayers, setIsLoadingLayers] = useState(false);
  
  // Booking state
  const [bookingDialogOpen, setBookingDialogOpen] = useState(false);
  const [selectedBillboard, setSelectedBillboard] = useState<Billboard | null>(null);
  
  // INEGI data for search cards
  const [inegiDataMap, setInegiDataMap] = useState<Record<string, INEGICardData>>({});

  // Save scroll position before navigating away
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (listRef.current) {
        sessionStorage.setItem('searchScrollPos', String(listRef.current.scrollTop));
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  // Restore scroll position on mount
  useEffect(() => {
    const savedScroll = sessionStorage.getItem('searchScrollPos');
    if (savedScroll && listRef.current) {
      setTimeout(() => {
        listRef.current?.scrollTo(0, parseInt(savedScroll));
        sessionStorage.removeItem('searchScrollPos');
      }, 100);
    }
  }, []);

  // Sync filters to URL params
  useEffect(() => {
    const params = new URLSearchParams(searchParams);
    if (confirmedLocation) params.set('location', confirmedLocation);
    
    const hasFilters = Object.keys(filters).some(k => {
      const v = filters[k];
      return v && (Array.isArray(v) ? v.length > 0 : true);
    });
    if (hasFilters) {
      params.set('filters', JSON.stringify(filters));
    } else {
      params.delete('filters');
    }
    
    if (dateFilter?.from && dateFilter?.to) {
      params.set('dateFrom', dateFilter.from);
      params.set('dateTo', dateFilter.to);
    } else {
      params.delete('dateFrom');
      params.delete('dateTo');
    }
    
    setSearchParams(params, { replace: true });
  }, [filters, dateFilter, confirmedLocation]);

  const handleToggleCompare = (id: string) => {
    setCompareIds(prev => {
      if (prev.includes(id)) {
        return prev.filter(i => i !== id);
      }
      if (prev.length >= 4) {
        toast.error('Máximo 4 espectaculares para comparar');
        return prev;
      }
      return [...prev, id];
    });
  };

  // Generate a bbox from coordinates when we have a point location but no bbox/city
  // This enables proximity-based search (~5km radius) similar to Airbnb
  const billboardFilters = useMemo(() => {
    // If we already have a bbox from the location selection, use it
    if (selectedLocationData?.bbox) {
      return {
        location: confirmedLocation,
        city: selectedLocationData?.city,
        bbox: selectedLocationData.bbox as [number, number, number, number],
      };
    }
    // If we have coordinates (e.g. from a POI search) but no bbox, generate one
    if (selectedLocationData?.center) {
      const [lng, lat] = selectedLocationData.center;
      // ~10km radius in degrees to capture nearby billboards across the city
      const latDelta = 0.09;
      const lngDelta = 0.11;
      return {
        location: confirmedLocation,
        bbox: [lng - lngDelta, lat - latDelta, lng + lngDelta, lat + latDelta] as [number, number, number, number],
      };
    }
    // Fallback to text-based location/city filtering
    return {
      location: confirmedLocation,
      city: selectedLocationData?.city,
    };
  }, [confirmedLocation, selectedLocationData]);

  // Fetch billboards - exclude paused properties
  const { billboards, isLoading: isLoadingBillboards } = useBillboards(billboardFilters);

  // Fetch review stats for all billboards
  const { statsMap: reviewStatsMap } = useBillboardReviewStats();

  // Fetch INEGI data for all billboards (cached data only for performance)
  useEffect(() => {
    const fetchINEGIDataForBillboards = async () => {
      if (billboards.length === 0) return;
      
      const billboardIds = billboards.map(b => b.id);
      
      const { data, error } = await supabase
        .from('inegi_demographics')
        .select('billboard_id, socioeconomic_level, nearby_businesses_count')
        .in('billboard_id', billboardIds);
      
      if (data && !error) {
        const map: Record<string, INEGICardData> = {};
        data.forEach(d => {
          map[d.billboard_id] = {
            socioeconomicLevel: d.socioeconomic_level || undefined,
            nearbyBusinessesCount: d.nearby_businesses_count || undefined,
          };
        });
        setInegiDataMap(map);
      }
    };
    
    fetchINEGIDataForBillboards();
  }, [billboards]);

  // Check availability when date filter changes
  useEffect(() => {
    const checkAvailability = async () => {
      if (!dateFilter?.from || !dateFilter?.to || billboards.length === 0) {
        setUnavailableBillboardIds(new Set());
        return;
      }

      const billboardIds = billboards.map(b => b.id);
      
      // Only approved bookings block availability (pending does NOT block)
      const { data: conflictingBookings } = await supabase
        .from('bookings')
        .select('billboard_id')
        .in('billboard_id', billboardIds)
        .in('status', ['approved'])
        .lte('start_date', dateFilter.to)
        .gte('end_date', dateFilter.from);
      
      const { data: conflictingBlocked } = await supabase
        .from('blocked_dates')
        .select('billboard_id')
        .in('billboard_id', billboardIds)
        .lte('start_date', dateFilter.to)
        .gte('end_date', dateFilter.from);
      
      const conflictIds = new Set([
        ...(conflictingBookings?.map(b => b.billboard_id) || []),
        ...(conflictingBlocked?.map(b => b.billboard_id) || []),
      ]);
      
      setUnavailableBillboardIds(conflictIds);
    };

    checkAvailability();
  }, [dateFilter, billboards]);

  // Transform billboards to property format - filter out paused properties
  const allProperties = useMemo(() => 
    billboards
      .filter(b => b.is_available && !b.pause_reason)
      .map(b => transformBillboardToProperty(b, reviewStatsMap[b.id])),
    [billboards, reviewStatsMap]
  );

  // Apply filters to properties
  const properties = useMemo(() => {
    let filtered = [...allProperties];

    if (filters["traffic"]?.length > 0) {
      filtered = filtered.filter(p => {
        const views = parseInt(p.viewsPerDay.replace(/[^0-9]/g, '')) || 0;
        if (filters["traffic"].includes('high') && views >= 30000) return true;
        if (filters["traffic"].includes('medium') && views >= 15000 && views < 30000) return true;
        if (filters["traffic"].includes('low') && views < 15000) return true;
        return false;
      });
    }

    if (filters["size"]?.length > 0) {
      filtered = filtered.filter(p => {
        const sizeParts = p.size.match(/(\d+\.?\d*)/g);
        if (!sizeParts || sizeParts.length < 2) return false;
        const area = parseFloat(sizeParts[0] ?? '') * parseFloat(sizeParts[1] ?? '');
        if (filters["size"].includes('small') && area < 20) return true;
        if (filters["size"].includes('medium') && area >= 20 && area < 50) return true;
        if (filters["size"].includes('large') && area >= 50) return true;
        return false;
      });
    }

    if (filters["priceRange"]?.length > 0) {
      filtered = filtered.filter(p => {
        const price = parseInt(p.price.replace(/[^0-9]/g, '')) || 0;
        if (filters["priceRange"].includes('budget') && price < 10000) return true;
        if (filters["priceRange"].includes('standard') && price >= 10000 && price < 25000) return true;
        if (filters["priceRange"].includes('premium') && price >= 25000 && price < 50000) return true;
        if (filters["priceRange"].includes('exclusive') && price >= 50000) return true;
        return false;
      });
    }

    if (filters["illumination"]?.length > 0) {
      filtered = filtered.filter(p => {
        const billboard = billboards.find(b => b.id === p.id);
        if (!billboard) return false;
        if (filters["illumination"].includes('led') && billboard.illumination === 'led') return true;
        if (filters["illumination"].includes('traditional') && billboard.illumination === 'tradicional') return true;
        if (filters["illumination"].includes('none') && billboard.illumination === 'ninguna') return true;
        return false;
      });
    }

    if (filters["billboardType"]?.length > 0) {
      filtered = filtered.filter(p => {
        const billboard = billboards.find(b => b.id === p.id);
        if (!billboard) return false;
        return filters["billboardType"].includes(billboard.billboard_type);
      });
    }

    // "Disponible" quick filter — only show billboards available right now
    if (filters["availability"]?.includes('available')) {
      filtered = filtered.filter(p => {
        const billboard = billboards.find(b => b.id === p.id);
        if (!billboard) return false;
        return billboard.is_available && !billboard.pause_reason;
      });
    }

    if (filters["socioeconomicLevel"]?.length > 0) {
      filtered = filtered.filter(p => {
        const inegiData = inegiDataMap[p.id];
        if (!inegiData?.socioeconomicLevel) return false;
        
        const nse = inegiData.socioeconomicLevel.toLowerCase();
        
        for (const filterValue of filters["socioeconomicLevel"]) {
          if (filterValue === 'alto' && nse.includes('alto') && !nse.includes('medio')) return true;
          if (filterValue === 'medio-alto' && (nse.includes('medio-alto') || nse.includes('medio alto'))) return true;
          if (filterValue === 'medio' && nse === 'medio') return true;
          if (filterValue === 'bajo' && nse.includes('bajo')) return true;
        }
        return false;
      });
    }

    if (dateFilter?.from && dateFilter?.to) {
      filtered = filtered.filter(p => !unavailableBillboardIds.has(p.id));
    }

    if (filters["order"]?.length > 0) {
      const order = filters["order"][0];
      if (order === 'price_asc') {
        filtered.sort((a, b) => {
          const priceA = parseInt(a.price.replace(/[^0-9]/g, '')) || 0;
          const priceB = parseInt(b.price.replace(/[^0-9]/g, '')) || 0;
          return priceA - priceB;
        });
      } else if (order === 'price_desc') {
        filtered.sort((a, b) => {
          const priceA = parseInt(a.price.replace(/[^0-9]/g, '')) || 0;
          const priceB = parseInt(b.price.replace(/[^0-9]/g, '')) || 0;
          return priceB - priceA;
        });
      } else if (order === 'views_desc') {
        filtered.sort((a, b) => {
          const viewsA = parseInt(a.viewsPerDay.replace(/[^0-9]/g, '')) || 0;
          const viewsB = parseInt(b.viewsPerDay.replace(/[^0-9]/g, '')) || 0;
          return viewsB - viewsA;
        });
      }
    }

    return filtered;
  }, [allProperties, filters, billboards, inegiDataMap, dateFilter, unavailableBillboardIds]);

  // Caras de una misma estructura: una tarjeta / un pin por estructura, selector de cara dentro
  const [activeFaceByGroup, setActiveFaceByGroup] = useState<Record<string, string>>({});

  const facedProperties = useMemo(() => {
    const byGroup: Record<string, MapProperty[]> = {};
    properties.forEach(p => {
      const key = p.groupKey || p.id;
      (byGroup[key] ||= []).push(p);
    });
    const meta = (id: string) => billboards.find(b => b.id === id);
    Object.keys(byGroup).forEach((key) => {
      byGroup[key] = [...(byGroup[key] ?? [])]
        .sort((a, b) => {
          const la = meta(a.id)?.face_label || '';
          const lb = meta(b.id)?.face_label || '';
          return la && lb ? la.localeCompare(lb) : (meta(a.id)?.created_at || '').localeCompare(meta(b.id)?.created_at || '');
        })
        .map((f, i) => ({ ...f, faceLabel: normalizeFaceLabel(meta(f.id)?.face_label, i) }));
    });
    return byGroup;
  }, [properties, billboards]);

  // Una propiedad por estructura (la cara activa), con sus hermanas en `siblings`
  const displayProperties = useMemo(() => {
    const seen = new Set<string>();
    const out: MapProperty[] = [];
    properties.forEach((p) => {
      const key = p.groupKey || p.id;
      if (seen.has(key)) return;
      seen.add(key);
      const faces = facedProperties[key] || [p];
      const active = faces.find(f => f.id === activeFaceByGroup[key]) || faces[0] || p;
      out.push({ ...active, siblings: faces.length > 1 ? faces : undefined });
    });
    return out;
  }, [facedProperties, activeFaceByGroup, properties]);

  // Si se selecciona una cara (pin, popup, etc.), esa pasa a ser la activa de su estructura
  useEffect(() => {
    if (!selectedPropertyId) return;
    const p = properties.find(x => x.id === selectedPropertyId);
    if (p?.groupKey && activeFaceByGroup[p.groupKey] !== p.id) {
      setActiveFaceByGroup(prev => ({ ...prev, [p.groupKey as string]: p.id }));
    }
  }, [selectedPropertyId, properties]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleFaceChange = (id: string) => setSelectedPropertyId(id);

  const handleFiltersChange = (newFilters: Record<string, any>) => {
    if (newFilters["dateRange"]) {
      setDateFilter(newFilters["dateRange"]);
    } else {
      setDateFilter(undefined);
    }
    setFilters(newFilters);
  };

  const handleFiltersPreview = useCallback((previewFilters: Record<string, any>): number => {
    let filtered = [...allProperties];

    if (previewFilters["traffic"]?.length > 0) {
      filtered = filtered.filter(p => {
        const views = parseInt(p.viewsPerDay.replace(/[^0-9]/g, '')) || 0;
        if (previewFilters["traffic"].includes('high') && views >= 30000) return true;
        if (previewFilters["traffic"].includes('medium') && views >= 15000 && views < 30000) return true;
        if (previewFilters["traffic"].includes('low') && views < 15000) return true;
        return false;
      });
    }

    if (previewFilters["size"]?.length > 0) {
      filtered = filtered.filter(p => {
        const sizeParts = p.size.match(/(\d+\.?\d*)/g);
        if (!sizeParts || sizeParts.length < 2) return false;
        const area = parseFloat(sizeParts[0] ?? '') * parseFloat(sizeParts[1] ?? '');
        if (previewFilters["size"].includes('small') && area < 20) return true;
        if (previewFilters["size"].includes('medium') && area >= 20 && area < 50) return true;
        if (previewFilters["size"].includes('large') && area >= 50) return true;
        return false;
      });
    }

    if (previewFilters["priceRange"]?.length > 0) {
      filtered = filtered.filter(p => {
        const price = parseInt(p.price.replace(/[^0-9]/g, '')) || 0;
        if (previewFilters["priceRange"].includes('budget') && price < 10000) return true;
        if (previewFilters["priceRange"].includes('standard') && price >= 10000 && price < 25000) return true;
        if (previewFilters["priceRange"].includes('premium') && price >= 25000 && price < 50000) return true;
        if (previewFilters["priceRange"].includes('exclusive') && price >= 50000) return true;
        return false;
      });
    }

    if (previewFilters["illumination"]?.length > 0) {
      filtered = filtered.filter(p => {
        const billboard = billboards.find(b => b.id === p.id);
        if (!billboard) return false;
        if (previewFilters["illumination"].includes('led') && billboard.illumination === 'led') return true;
        if (previewFilters["illumination"].includes('traditional') && billboard.illumination === 'tradicional') return true;
        if (previewFilters["illumination"].includes('none') && billboard.illumination === 'ninguna') return true;
        return false;
      });
    }

    if (previewFilters["billboardType"]?.length > 0) {
      filtered = filtered.filter(p => {
        const billboard = billboards.find(b => b.id === p.id);
        if (!billboard) return false;
        return previewFilters["billboardType"].includes(billboard.billboard_type);
      });
    }

    if (previewFilters["availability"]?.includes('available')) {
      filtered = filtered.filter(p => {
        const billboard = billboards.find(b => b.id === p.id);
        if (!billboard) return false;
        return billboard.is_available && !billboard.pause_reason;
      });
    }

    return filtered.length;
  }, [allProperties, billboards]);

  const handleMapLayerChange = (layer: keyof MapLayers, enabled: boolean) => {
    setMapLayers(prev => ({ ...prev, [layer]: enabled }));
    
    if (layer === 'trafficHistory' && enabled) {
      setMapLayers(prev => ({ ...prev, traffic: false, trafficHistory: true }));
    } else if (layer === 'traffic' && enabled) {
      setMapLayers(prev => ({ ...prev, traffic: true, trafficHistory: false }));
    }
  };

  const handlePOICategoryChange = (category: keyof POICategories, enabled: boolean) => {
    setPoiCategories(prev => ({ ...prev, [category]: enabled }));
  };

  const handleTrafficHourChange = (hour: number) => {
    setTrafficHour(hour);
  };

  const handleReserveClick = (property: Pick<MapProperty, 'id'>) => {
    if (!user) {
      toast.error('Debes iniciar sesión para reservar');
      navigate('/auth');
      return;
    }

    if (userRole !== 'business') {
      toast.error('Solo los negocios pueden reservar espectaculares');
      return;
    }

    const billboard = billboards.find(b => b.id === property.id);
    
    if (billboard) {
      // Check if property is paused
      if (!billboard.is_available || billboard.pause_reason) {
        toast.error('Este espectacular no está disponible actualmente');
        return;
      }
      setSelectedBillboard(billboard);
      setBookingDialogOpen(true);
    }
  };

  // Save scroll position and current URL before navigating to detail
  const handlePropertyClick = (id: string) => {
    if (listRef.current) {
      sessionStorage.setItem('searchScrollPos', String(listRef.current.scrollTop));
    }
    // Save the full search URL with params so back button can restore it
    sessionStorage.setItem('lastSearchUrl', `/search?${searchParams.toString()}`);
    setSelectedPropertyId(id);
  };

  // Map component for mobile view
  const mapComponent = useMemo(() => {
    if (isLoadingToken || !mapboxToken) return null;
    return (
      <SearchMap
        ref={mapRef}
        properties={displayProperties}
        selectedPropertyId={selectedPropertyId}
        onPropertySelect={setSelectedPropertyId}
        onFaceChange={handleFaceChange}
        mapboxToken={mapboxToken}
        searchLocation={confirmedLocation}
        selectedBounds={selectedLocationData?.bbox}
        selectedCenter={selectedLocationData?.center}
        selectedPlaceType={selectedLocationData?.placeType}
        onReserveClick={handleReserveClick}
        layers={mapLayers}
        poiCategories={poiCategories}
        trafficHour={trafficHour}
        onLoadingChange={setIsLoadingLayers}
        compareIds={compareIds}
        onToggleCompare={handleToggleCompare}
        isCompareMode={isCompareMode}
        hidePopup={true}
      />
    );
  }, [isLoadingToken, mapboxToken, displayProperties, selectedPropertyId, confirmedLocation, selectedLocationData, mapLayers, poiCategories, trafficHour, compareIds, isCompareMode]);

  // Mobile View
  if (isMobile) {
    return (
      <div className="theme-light contents">
        <MobileSearchView
          properties={displayProperties}
          selectedPropertyId={selectedPropertyId}
          onPropertySelect={setSelectedPropertyId}
          onFiltersChange={handleFiltersChange}
          onFiltersPreview={handleFiltersPreview}
          resultsCount={displayProperties.length}
          isLoading={isLoadingBillboards}
          inegiDataMap={inegiDataMap}
          onReserveClick={handleReserveClick}
          mapComponent={mapComponent}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          onLocationSelect={(placeName, structured) => {
            setSearchQuery(placeName);
            setConfirmedLocation(placeName);
            setSelectedLocationData(structured);
          }}
          mapboxToken={mapboxToken}
        />
        
        {selectedBillboard && (
          <BookingDialog
            open={bookingDialogOpen}
            onOpenChange={setBookingDialogOpen}
            billboard={selectedBillboard}
          />
        )}
        
        <MobileNavBar />
      </div>
    );
  }

  // Desktop View
  return (
    <div className="theme-light h-screen bg-background text-foreground flex flex-col overflow-hidden">
      <BusinessHeader />

      <div className="bg-card border-b border-border shrink-0 px-4 py-2">
        <div className="flex items-center gap-3">
          <Link to="/" className="text-foreground hover:text-primary transition-colors shrink-0">
            <ArrowLeft className="w-5 h-5" />
          </Link>

          <LocationAutocomplete
            value={searchQuery}
            onChange={setSearchQuery}
            onSelect={(location, structured) => {
              setSearchQuery(location.place_name);
              setConfirmedLocation(location.place_name);
              setSelectedLocationData(structured);
            }}
            mapboxToken={mapboxToken}
            placeholder="Buscar ubicación..."
            className="flex-1 max-w-md"
          />
          
          <Badge variant="secondary" className="hidden sm:flex shrink-0">
            {isLoadingBillboards ? '...' : displayProperties.length} resultados
          </Badge>

          <FiltersDialog 
            onFiltersChange={handleFiltersChange}
            onFiltersPreview={handleFiltersPreview}
            resultsCount={displayProperties.length}
          />
        </div>
      </div>

      <main className="flex-1 flex min-h-0 relative">
        <div ref={listRef} className="w-[480px] shrink-0 h-full overflow-y-auto p-4">
          {displayProperties.length === 0 && !isLoadingBillboards ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-12">
              <MapPin className="w-12 h-12 text-primary mb-4" />
              <h3 className="text-foreground text-lg font-semibold mb-2">No hay espectaculares disponibles</h3>
              <p className="text-muted-foreground text-sm max-w-md">
                No encontramos espectaculares en esta ubicación. Intenta buscar en otra zona o con diferentes filtros.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {displayProperties.map((property) => (
                <SearchResultCard
                  key={property.id}
                  property={property}
                  isSelected={property.id === selectedPropertyId}
                  onClick={() => handlePropertyClick(property.id)}
                  isInCompare={compareIds.includes(property.id)}
                  onToggleCompare={handleToggleCompare}
                  inegiData={inegiDataMap[property.id]}
                  onFaceChange={handleFaceChange}
                />
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 h-full relative">
          {isLoadingToken ? (
            <div className="absolute inset-0 flex items-center justify-center bg-card">
              <div className="text-muted-foreground">Cargando mapa...</div>
            </div>
          ) : mapboxToken ? (
            <SearchMap
              ref={mapRef}
              properties={displayProperties}
              selectedPropertyId={selectedPropertyId}
              onPropertySelect={setSelectedPropertyId}
              onFaceChange={handleFaceChange}
              mapboxToken={mapboxToken}
              searchLocation={confirmedLocation}
              selectedBounds={selectedLocationData?.bbox}
              selectedCenter={selectedLocationData?.center}
              selectedPlaceType={selectedLocationData?.placeType}
              onReserveClick={handleReserveClick}
              layers={mapLayers}
              poiCategories={poiCategories}
              trafficHour={trafficHour}
              onLoadingChange={setIsLoadingLayers}
              compareIds={compareIds}
              onToggleCompare={handleToggleCompare}
              isCompareMode={isCompareMode}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-card">
              <div className="text-center p-8">
                <MapPin className="w-12 h-12 text-primary mx-auto mb-4" />
                <p className="text-foreground mb-2">Token de Mapbox no configurado</p>
                <p className="text-muted-foreground text-sm">
                  Configura tu token de Mapbox en las variables de entorno
                </p>
              </div>
            </div>
          )}
        </div>
      </main>

      {compareIds.length >= 2 && (
        <div className="fixed bottom-6 right-6 z-40 animate-in slide-in-from-bottom-4 duration-300">
          <button
            onClick={() => setShowComparison(true)}
            className="flex items-center gap-2 px-6 py-3 bg-primary text-background rounded-full font-bold shadow-2xl hover:bg-primary/90 hover:scale-105 transition-all"
          >
            <BarChart2 className="w-5 h-5" />
            Comparar ({compareIds.length})
          </button>
          <button
            onClick={() => setCompareIds([])}
            className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center hover:bg-red-600 transition-colors"
            aria-label="Limpiar comparación"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {compareIds.length === 1 && (
        <div className="fixed bottom-6 right-6 z-40 px-4 py-2 bg-card border border-border rounded-full text-sm text-muted-foreground shadow-lg animate-in fade-in duration-300">
          Selecciona 1 más para comparar
        </div>
      )}

      {showComparison && (
        <ComparisonPanel
          properties={properties.filter(p => compareIds.includes(p.id)).map(p => ({ ...p, inegiData: inegiDataMap[p.id] }))}
          onClose={() => setShowComparison(false)}
          onRemove={(id) => setCompareIds(prev => prev.filter(i => i !== id))}
          onReserve={(property) => {
            const billboard = billboards.find(b => b.id === property.id);
            if (billboard) {
              setSelectedBillboard(billboard);
              setBookingDialogOpen(true);
              setShowComparison(false);
            }
          }}
        />
      )}

      {selectedBillboard && (
        <BookingDialog
          open={bookingDialogOpen}
          onOpenChange={setBookingDialogOpen}
          billboard={selectedBillboard}
        />
      )}
      
      <MobileNavBar />
    </div>
  );
};

export default SearchPage;
