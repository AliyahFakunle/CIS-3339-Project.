import { createApp, markRaw } from "vue";
import router from "./router";
import App from "./App.vue";
import "./index.css";
import Toast from "vue-toastification";
// Import the CSS or use your own!
import "vue-toastification/dist/index.css";
//state management library
import { createPinia } from 'pinia'

import { useLoggedInUserStore } from "./store/loggedInUser";
import { configureUnauthorizedHandler } from './api/api';

const app = createApp(App);

//create a pinia root store
const pinia = createPinia();
//pinia should be able to use router - has to be setup as plugin
pinia.use(({ store }) => {
  store.$router = markRaw(router)
});

//add pinia object to our instance
app.use(pinia)
const user = useLoggedInUserStore(pinia);
configureUnauthorizedHandler(() => {
  user.clearSession();
  if (router.currentRoute.value.path !== '/login') {
    return router.replace('/login');
  }
});
// F4: restore auth before the router performs its initial navigation.
user.restoreSession();
app.use(router);

const options = {
  position: 'bottom-right'
};
app.use(Toast, options);
app.mount("#app");
