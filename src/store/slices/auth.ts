import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface IAuthState {
  token: string;
  permissions: Array<unknown>;
  accessToken?: string;
  user?: {
    userName: string;
    email?: string;
  };
}

export const initialState: IAuthState = {
  token: '',
  permissions: [],
  accessToken: undefined,
  user: undefined,
};

const authSlice = createSlice({
  name: 'authSlice',
  initialState,
  reducers: {
    login: (state, action: PayloadAction<{ token: string; user: { userName: string; email?: string } }>) => {
      state.token = action.payload.token;
      state.user = action.payload.user;
    },
    logout: (state) => {
      state.token = '';
      state.user = undefined;
      state.accessToken = undefined;
      state.permissions = [];
    },
    setAccessToken: (state, action: PayloadAction<string>) => {
      state.accessToken = action.payload;
    },
  },
});

const { actions, reducer } = authSlice;
export const { login, logout, setAccessToken } = actions;

export default reducer;
