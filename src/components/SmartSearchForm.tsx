import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from '@/lib/router-compat';
import { supabase } from '@/integrations/supabase/client';
import { MapPin, Loader2, Sparkles, Navigation, Store, Building2 } from 'lucide-react';

interface SearchResult {
  id: string;
  name: string;
  type: string;
  category: string;
  address: string;
  municipality: string;
  countrySubdivision: string;
  lat: number;
  lon: number;
  distance: number | null;
  displayName: string;
  displayContext: string;
}

interface SmartSearchFormProps {
  onSearch?: ((query: string, isAISearch?: boolean) => void) | undefined;
}

const SmartSearchForm: React.FC<SmartSearchFormProps> = ({ onSearch }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [hasInteracted, setHasInteracted] = useState(false);
  const [suggestions, setSuggestions] = useState<SearchResult[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const placeholderText = 'Busca una plaza o negocio (ej. Costco, Plaza Centenario)';

  // Get user's location
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        },
        (error) => {
          console.log('Location access denied or unavailable:', error);
          // Default to Mexico City if location denied
          setUserLocation({ lat: 19.4326, lng: -99.1332 });
        }
      );
    }
  }, []);

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch suggestions using TomTom via edge function
  useEffect(() => {
    if (!searchQuery || searchQuery.length < 2) {
      setSuggestions([]);
      return;
    }

    // Check if this looks like a natural language query (AI search)
    const isNaturalLanguage = /quiero|busco|cerca|necesito|muestra|encuentra/i.test(searchQuery);
    if (isNaturalLanguage) {
      setSuggestions([]);
      return;
    }

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(async () => {
      setIsLoading(true);
      try {
        // Use TomTom search via edge function for POI + address support
        const { data, error } = await supabase.functions.invoke('search-poi', {
          body: {
            query: searchQuery,
            lat: userLocation?.lat,
            lon: userLocation?.lng,
            limit: 8,
          }
        });

        if (error) throw error;

        if (data?.success && data?.results) {
          setSuggestions(data.results);
          setShowSuggestions(true);
        }
      } catch (error) {
        console.error('Error fetching suggestions:', error);
        setSuggestions([]);
      } finally {
        setIsLoading(false);
      }
    }, 250); // 250ms debounce

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [searchQuery, userLocation]);

  const handleSelectSuggestion = (suggestion: SearchResult) => {
    const displayName = suggestion.displayName || suggestion.name;
    setSearchQuery(displayName);
    setShowSuggestions(false);
    onSearch?.(displayName, false);
    navigate(`/search?location=${encodeURIComponent(displayName)}&lat=${suggestion.lat}&lng=${suggestion.lon}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const query = searchQuery || 'Ciudad de México';
    
    // Check if this is a natural language / AI search
    const isNaturalLanguage = /quiero|busco|cerca|necesito|muestra|encuentra/i.test(query);
    
    onSearch?.(query, isNaturalLanguage);
    navigate(`/search?location=${encodeURIComponent(query)}${isNaturalLanguage ? '&ai=true' : ''}`);
    setShowSuggestions(false);
  };

  const handleFocus = () => {
    setHasInteracted(true);
    if (suggestions.length > 0) {
      setShowSuggestions(true);
    }
  };

  const displayText = hasInteracted ? searchQuery : placeholderText;
  const isNaturalLanguageQuery = /quiero|busco|cerca|necesito|muestra|encuentra/i.test(searchQuery);

  const getTypeIcon = (type: string, suggestion?: SearchResult) => {
    if (type === 'POI') return <Store className="w-5 h-5 text-primary" />;
    if (type === 'Geography') {
      const name = suggestion?.displayName || suggestion?.name || '';
      const municipality = suggestion?.municipality || '';
      if (municipality && name.toLowerCase().includes(municipality.toLowerCase())) {
        return <MapPin className="w-5 h-5 text-primary" />;
      }
      return <Building2 className="w-5 h-5 text-primary" />;
    }
    if (type === 'Street') return <Building2 className="w-5 h-5 text-primary" />;
    return <MapPin className="w-5 h-5 text-primary" />;
  };

  const getTypeLabel = (type: string, suggestion?: SearchResult) => {
    // For Geography type, check if it's a city (municipality matches the name)
    if (type === 'Geography') {
      const name = suggestion?.displayName || suggestion?.name || '';
      const municipality = suggestion?.municipality || '';
      if (municipality && name.toLowerCase().includes(municipality.toLowerCase())) {
        return 'Ciudad';
      }
      return 'Zona';
    }
    const labels: Record<string, string> = {
      POI: 'Lugar',
      Street: 'Calle',
      Address: 'Dirección',
      'Cross Street': 'Intersección',
    };
    return labels[type] || 'Ubicación';
  };

  return (
    <div className="flex w-full max-w-[650px] flex-col items-center gap-4 mx-auto max-md:max-w-[580px] max-sm:max-w-[95%]">
      <p className="self-stretch text-white text-center text-base font-normal">
        ¡El espacio perfecto para tu marca!
      </p>

      <div className="relative w-full">
        <form
          onSubmit={handleSubmit}
          className="flex justify-between items-center gap-3 self-stretch border bg-[rgba(255,255,255,0.03)] px-8 py-5 rounded-[100px] border-solid border-[rgba(255,255,255,0.25)] max-sm:gap-2 max-sm:px-6 max-sm:py-4"
          style={{
            boxShadow: '8px 8px 20px rgba(0, 0, 0, 0.4), 4px 4px 10px rgba(0, 0, 0, 0.3)',
          }}
        >
          <div className="flex flex-col items-start flex-[1_0_0]">
            <label htmlFor="search-input" className="sr-only">
              Buscar espacios publicitarios
            </label>
            <div className="relative w-full flex items-center gap-2">
              {isNaturalLanguageQuery ? (
                <Sparkles className="w-5 h-5 text-primary shrink-0" />
              ) : (
                <MapPin className="w-5 h-5 text-white/50 shrink-0" />
              )}
              <input
                ref={inputRef}
                id="search-input"
                type="text"
                value={displayText}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={handleFocus}
                className="w-full text-white text-xl leading-[1.4] bg-transparent border-none outline-hidden max-md:text-lg max-sm:text-base placeholder:text-white/70"
                placeholder={placeholderText}
              />
              {isLoading && (
                <Loader2 className="w-5 h-5 text-white/50 animate-spin shrink-0" />
              )}
            </div>
          </div>

          <button
            type="submit"
            className="flex w-12 h-12 justify-center items-center shrink-0 bg-[rgba(255,255,255,0.08)] rounded-full max-sm:w-10 max-sm:h-10 hover:bg-[rgba(255,255,255,0.15)] transition-colors"
            aria-label="Buscar"
          >
            {isNaturalLanguageQuery ? (
              <Sparkles className="w-5 h-5 text-primary" />
            ) : (
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                <g clipPath="url(#clip0_search)">
                  <path
                    d="M14.4244 13.2936L17.8508 16.7192L16.7188 17.8512L13.2932 14.4248C12.0186 15.4466 10.4332 16.0023 8.79961 16C4.82521 16 1.59961 12.7744 1.59961 8.79998C1.59961 4.82558 4.82521 1.59998 8.79961 1.59998C12.774 1.59998 15.9996 4.82558 15.9996 8.79998C16.0019 10.4336 15.4462 12.019 14.4244 13.2936ZM12.8196 12.7C13.8349 11.6559 14.4019 10.2563 14.3996 8.79998C14.3996 5.70558 11.8932 3.19998 8.79961 3.19998C5.70521 3.19998 3.19961 5.70558 3.19961 8.79998C3.19961 11.8936 5.70521 14.4 8.79961 14.4C10.256 14.4023 11.6555 13.8353 12.6996 12.82L12.8196 12.7Z"
                    fill="white"
                  />
                </g>
                <defs>
                  <clipPath id="clip0_search">
                    <rect width="19.2" height="19.2" rx="4.8" fill="white" />
                  </clipPath>
                </defs>
              </svg>
            )}
          </button>
        </form>

        {/* Suggestions dropdown - positioned absolutely below form */}
        {showSuggestions && suggestions.length > 0 && (
          <div
            ref={dropdownRef}
            className="absolute top-full left-0 right-0 mt-2 bg-muted border border-white/10 rounded-2xl overflow-hidden shadow-2xl z-[9999]"
            style={{ maxHeight: '400px', overflowY: 'auto' }}
          >
            {userLocation && (
              <div className="px-4 py-2 border-b border-white/5 flex items-center gap-2 text-xs text-muted-foreground bg-muted">
                <Navigation className="w-3 h-3" />
                <span>Mostrando resultados cerca de ti</span>
              </div>
            )}
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.id}
                type="button"
                onClick={() => handleSelectSuggestion(suggestion)}
                className="w-full px-5 py-4 flex items-start gap-3 text-left hover:bg-white/10 transition-colors border-b border-white/5 last:border-b-0 bg-muted"
              >
                {getTypeIcon(suggestion.type, suggestion)}
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-white truncate">{suggestion.displayName || suggestion.name}</p>
                  <p className="text-sm text-white/50 truncate">{suggestion.displayContext || suggestion.address}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-xs text-muted-foreground bg-white/5 px-2 py-1 rounded-full shrink-0">
                    {getTypeLabel(suggestion.type, suggestion)}
                  </span>
                  {suggestion.distance && (
                    <span className="text-xs text-muted-foreground">{(suggestion.distance / 1000).toFixed(1)} km</span>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* AI search hint */}
      {isNaturalLanguageQuery && (
        <div className="flex items-center gap-2 text-primary text-sm">
          <Sparkles className="w-4 h-4" />
          <span>Búsqueda con IA activada</span>
        </div>
      )}
    </div>
  );
};

export default SmartSearchForm;
