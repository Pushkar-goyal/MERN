import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import toast from "react-hot-toast";
import { get, message, mutate } from "./api";

const Context = createContext(null);
export const useCampus = () => useContext(Context);

export function CampusProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [theme, setTheme] = useState(() =>
    localStorage.getItem("campus-theme") === "dark" ? "dark" : "light",
  );
  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const fresh = await get("/auth/me");
      setUser(fresh);
      setTheme(fresh.preferences?.theme || "light");
    } catch (error) {
      if (error.response?.status !== 401) setError(message(error));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("campus-theme", theme);
  }, [theme]);
  async function authenticate(action, values) {
    const fresh = await mutate("post", "/auth/" + action, values);
    setUser(fresh);
    setTheme(fresh.preferences?.theme || "light");
  }
  async function logout() {
    try {
      await mutate("post", "/auth/logout");
      setUser(null);
    } catch (error) {
      toast.error(message(error));
    }
  }
  async function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    if (user) {
      try {
        setUser(
          await mutate("patch", "/users/me", { preferences: { theme: next } }),
        );
      } catch (error) {
        toast.error(message(error));
      }
    }
  }
  return (
    <Context.Provider
      value={{
        user,
        setUser,
        loading,
        error,
        refresh,
        theme,
        toggleTheme,
        authenticate,
        logout,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useQuery(path, params = {}, watch = false) {
  const query = JSON.stringify(params);
  const [state, setState] = useState({
    loading: Boolean(path),
    data: null,
    error: "",
  });
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((value) => value + 1), []);
  const key = path + "|" + query;
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    get(path, JSON.parse(query), controller.signal)
      .then((data) => setState({ key, loading: false, data, error: "" }))
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({ key, loading: false, data: null, error: message(error) });
      });
    return () => controller.abort();
  }, [path, query, revision, key]);
  useEffect(() => {
    if (!watch) return;
    window.addEventListener("campuschange", reload);
    return () => window.removeEventListener("campuschange", reload);
  }, [watch, reload]);
  return {
    ...(state.key === key
      ? state
      : { loading: Boolean(path), data: null, error: "" }),
    reload,
  };
}
