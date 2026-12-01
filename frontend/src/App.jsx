import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { RouterProvider } from "react-router-dom";

import { router } from "./app/router";
import { refreshUser } from "./features/auth/authThunks";
import Scroll from "./components/common/Scroll";

function App() {
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(refreshUser());
  }, [dispatch]);

  return (
    <Scroll>
      <RouterProvider router={router} />
    </Scroll>
  );
}

export default App;
