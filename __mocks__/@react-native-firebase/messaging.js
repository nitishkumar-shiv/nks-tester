module.exports = {
  getMessaging: jest.fn(() => ({})),
  requestPermission: jest.fn(async () => 1),
  getToken: jest.fn(async () => 'mock-fcm-token'),
  onMessage: jest.fn(() => () => {}),
  onTokenRefresh: jest.fn(() => () => {}),
  setBackgroundMessageHandler: jest.fn(),
  AuthorizationStatus: { AUTHORIZED: 1, PROVISIONAL: 2, DENIED: 0, NOT_DETERMINED: -1 },
};
