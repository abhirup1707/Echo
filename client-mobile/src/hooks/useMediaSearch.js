import { useEffect, useState } from "react";

// Ignore stale responses if the user types again or leaves the page.
export default function useMediaSearch(query, search, setResults) {
    const [loading, setLoading] = useState(Boolean(query.trim()));
    useEffect(() => {
        if (!query.trim()) {
            setResults([]);
            setLoading(false);
            return;
        }
        let active = true;
        setLoading(true);
        const timer = setTimeout(async () => {
            try {
                const items = await search(query);
                if (active) setResults(items || []);
            } catch {
                if (active) setResults([]);
            } finally {
                if (active) setLoading(false);
            }
        }, 400);
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [query, search, setResults]);
    return loading;
}
