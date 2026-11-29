import { API_BASE_URL } from '@/config/serverApiConfig';

import axios from 'axios';
import errorHandler from '@/request/errorHandler';
import successHandler from '@/request/successHandler';

function applyAuthHeader(data) {
  if (data?.success && data?.result?.token) {
    axios.defaults.headers.common['Authorization'] = `Bearer ${data.result.token}`;
  }
}

export const login = async ({ loginData }) => {
  try {
    const response = await axios.post(
      API_BASE_URL + `login?timestamp=${new Date().getTime()}`,
      loginData
    );

    const { status, data } = response;
    applyAuthHeader(data);

    successHandler(
      { data, status },
      {
        notifyOnSuccess: false,
        notifyOnFailed: true,
      }
    );
    return data;
  } catch (error) {
    return errorHandler(error);
  }
};

export const register = async ({ registerData }) => {
  try {
    const response = await axios.post(API_BASE_URL + `register`, registerData);

    const { status, data } = response;
    applyAuthHeader(data);

    successHandler(
      { data, status },
      {
        notifyOnSuccess: true,
        notifyOnFailed: true,
      }
    );
    return data;
  } catch (error) {
    return errorHandler(error);
  }
};

export const verify = async ({ userId, emailToken }) => {
  try {
    const response = await axios.get(API_BASE_URL + `verify/${userId}/${emailToken}`);

    const { status, data } = response;
    applyAuthHeader(data);

    successHandler(
      { data, status },
      {
        notifyOnSuccess: true,
        notifyOnFailed: true,
      }
    );
    return data;
  } catch (error) {
    return errorHandler(error);
  }
};

export const resetPassword = async ({ resetPasswordData }) => {
  try {
    const response = await axios.post(API_BASE_URL + `resetpassword`, resetPasswordData);

    const { status, data } = response;
    applyAuthHeader(data);

    successHandler(
      { data, status },
      {
        notifyOnSuccess: true,
        notifyOnFailed: true,
      }
    );
    return data;
  } catch (error) {
    return errorHandler(error);
  }
};
export const logout = async (token) => {
  axios.defaults.withCredentials = true;
  try {
    const headers =
      token && token !== 'undefined' && token !== 'null'
        ? { Authorization: `Bearer ${token}` }
        : undefined;
    const response = await axios.post(
      API_BASE_URL + `logout?timestamp=${new Date().getTime()}`,
      {},
      headers ? { headers } : undefined
    );
    delete axios.defaults.headers.common['Authorization'];
    return response.data;
  } catch (error) {
    delete axios.defaults.headers.common['Authorization'];
    return { success: true, result: {}, message: 'Logged out locally' };
  }
};
