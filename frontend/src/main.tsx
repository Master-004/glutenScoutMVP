// Monitoring first, so it can catch errors from everything loaded after it.
import { createRouter } from "./lib/monitoring";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Navigate, RouterProvider } from "react-router-dom";
import { Layout } from "./components/Layout";
import { StoreProvider } from "./lib/store";
import { Dashboard } from "./pages/Dashboard";
import { ErrorPage } from "./pages/ErrorPage";
import { Meal } from "./pages/Meal";
import { NotFound } from "./pages/NotFound";
import { MyMeals } from "./pages/MyMeals";
import { Profile } from "./pages/Other";
import { Privacy } from "./pages/Privacy";
import { Restaurant } from "./pages/Restaurant";
import { Search } from "./pages/Search";
import "./styles.css";

const router = createRouter([
  {
    element: <Layout />,
    errorElement: <ErrorPage standalone />,
    children: [
      {
        // A crash inside a page keeps the tab bar, so people can move on.
        errorElement: <ErrorPage />,
        children: [
          { path: "/", element: <Dashboard /> },
          { path: "/search", element: <Search /> },
          { path: "/my-meals", element: <MyMeals /> },
          // Old links and bookmarks to the Saved tab still land in the right place.
          { path: "/saved", element: <Navigate to="/my-meals" replace /> },
          { path: "/profile", element: <Profile /> },
          { path: "/privacy", element: <Privacy /> },
          { path: "/restaurants/:id", element: <Restaurant /> },
          { path: "/meals/:id", element: <Meal /> },
          { path: "*", element: <NotFound /> },
        ],
      },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <StoreProvider>
      <RouterProvider router={router} />
    </StoreProvider>
  </StrictMode>,
);
