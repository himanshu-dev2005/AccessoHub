import { configureStore } from '@reduxjs/toolkit';

import rootReducer from './rootReducer';
import storePersist from './storePersist';

const AUTH_INITIAL_STATE = {
  current: {},
  isLoggedIn: false,
  isLoading: false,
  isSuccess: false,
};

const savedAuth = storePersist.get('auth');
const hasValidToken =
  savedAuth?.isLoggedIn &&
  typeof savedAuth?.current?.token === 'string' &&
  savedAuth.current.token.length > 0 &&
  savedAuth.current.token !== 'undefined' &&
  savedAuth.current.token !== 'null';

if (savedAuth && !hasValidToken) {
  storePersist.remove('auth');
}

const auth_state = hasValidToken ? savedAuth : AUTH_INITIAL_STATE;

const initialState = { auth: auth_state };

const store = configureStore({
  reducer: rootReducer,
  preloadedState: initialState,
  devTools: import.meta.env.PROD === false,
});

export default store;
