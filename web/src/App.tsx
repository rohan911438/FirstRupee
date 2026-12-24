import { useEffect } from "react";
import { Shell } from "./components/Shell";
import { preloadFhe } from "./lib/fhe";
import { usePath } from "./lib/router";
import { Home } from "./pages/Home";
import { How } from "./pages/How";
import { OrderRoom } from "./pages/OrderRoom";

export function App() {
  const path = usePath();
  useEffect(preloadFhe, []);
  const order = /^\/o\/([^/]+)\/?$/.exec(path)?.[1];

  useEffect(() => {
    document.title = order ? `Order #${order} | FirstRupee` : path === "/how" ? "Privacy and limits | FirstRupee" : "FirstRupee";
  }, [order, path]);

  return (
    <Shell>
      <div className="page" key={path}>
      {order ? (
        <OrderRoom key={order} id={order} />
      ) : path === "/how" ? (
        <How />
      ) : path === "/" ? (
        <Home />
      ) : (
        <div className="empty">
          <h1>Page not found</h1>
          <a href="/">Back to start</a>
        </div>
      )}
      </div>
    </Shell>
  );
}
