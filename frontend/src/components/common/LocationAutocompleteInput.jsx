import { useEffect, useRef, useState } from 'react';
import { MapPin, Loader2, X } from 'lucide-react';
import * as locationService from '../../services/locationService';

export default function LocationAutocompleteInput({
  label,
  placeholder = 'Search place or address...',
  value,
  onSelect,
  biasCoords = null,
  rightAction = null,
  required = false,
}) {
  const [query, setQuery] = useState(value?.name || '');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const containerRef = useRef(null);
  const debounceRef = useRef(null);

  useEffect(() => {
    setQuery(value?.name || '');
  }, [value?.name]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleInputChange = (e) => {
    const nextText = e.target.value;
    setQuery(nextText);
    setError(null);

    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (nextText.trim().length < 2) {
      setResults([]);
      setOpen(false);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const items = await locationService.autocompleteLocations(nextText.trim(), biasCoords);
        setResults(items);
        setOpen(true);
      } catch (err) {
        setError(err.response?.data?.message || 'Could not load location suggestions');
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 350);
  };

  const handleChoose = (item) => {
    setQuery(item.name);
    setOpen(false);
    setResults([]);
    onSelect({
      name: item.name,
      address: item.address || '',
      coordinates: [item.lng, item.lat],
    });
  };

  const handleClear = () => {
    setQuery('');
    setResults([]);
    setOpen(false);
    onSelect(null);
  };

  return (
    <div ref={containerRef} className="relative">
      {label && (
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-sm font-medium text-[#1A1A1A]">
            {label}
            {required && <span className="text-[#DC2626] ml-0.5">*</span>}
          </label>
          {rightAction}
        </div>
      )}

      <div className="relative group">
        <MapPin className="w-4 h-4 text-[#64748B] group-focus-within:text-[#F5A623] transition-colors duration-150 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={handleInputChange}
          onFocus={() => results.length > 0 && setOpen(true)}
          placeholder={placeholder}
          className="w-full h-11 pl-9 pr-9 rounded-lg border border-[#CBD5E1] bg-white text-sm text-[#1A1A1A] placeholder:text-[#94A3B8] transition-[border-color,box-shadow] duration-150 ease-out focus:border-[#F5A623] focus:ring-2 focus:ring-[#F5A623]/20 focus:outline-none"
        />
        {loading ? (
          <Loader2 className="w-4 h-4 text-[#F5A623] animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
        ) : (
          query && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear location"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#1A1A1A]"
            >
              <X className="w-4 h-4" />
            </button>
          )
        )}
      </div>

      {error && <p className="mt-1 text-xs text-[#DC2626]">{error}</p>}

      {open && results.length > 0 && (
        <ul className="animate-enter-subtle absolute z-30 mt-1 w-full max-h-60 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white shadow-lg divide-y divide-[#F1F5F9]">
          {results.map((item, idx) => (
            <li key={`${item.placeId || idx}-${item.lat}-${item.lng}`}>
              <button
                type="button"
                onClick={() => handleChoose(item)}
                className="w-full text-left px-3.5 py-2.5 hover:bg-[#FFF5E0] transition-colors"
              >
                <p className="text-sm font-medium text-[#1A1A1A] truncate">{item.name}</p>
                {item.address && (
                  <p className="text-xs text-[#64748B] truncate">{item.address}</p>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
