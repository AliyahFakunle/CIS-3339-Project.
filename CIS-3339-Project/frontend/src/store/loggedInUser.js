// This pinia store contains state with respect to whether a user is logged in 
import { defineStore } from 'pinia'
import { useToast } from 'vue-toastification'
import { loginUser, logoutUser, setAuthHeader } from '../api/api' // import API calls
import jwt_decode from 'jwt-decode'; // import JSON Web Token decoder to decode the token into the user's information

//Notifications
const toast = useToast()

// Defining a store
export const useLoggedInUserStore = defineStore({
  id: 'loggedInUser',
  state: () => {
    return {
      name: "",
      role: "",
      isLoggedIn: false
    }
  },
  actions: {
    // F4: restore before router navigation; decoding does not replace server verification.
    restoreSession() {
      try {
        const token = localStorage.getItem('authToken');
        const decoded = jwt_decode(token);
        if (!Number.isFinite(decoded.exp) || decoded.exp * 1000 <= Date.now() ||
            !['viewer', 'editor'].includes(decoded.role) || token.split('.').length !== 3) {
          throw new Error('Invalid or expired session');
        }
        setAuthHeader(token);
        this.$patch({ isLoggedIn: true, role: decoded.role, name: decoded.name || '' });
        return true;
      } catch {
        this.clearSession();
        return false;
      }
    },
    // Shared cleanup for logout and rejected/expired sessions.
    clearSession() {
      logoutUser();
      this.$reset();
    },
    async login(username, password) {
      try {
        await loginUser(username, password);
        if (!this.restoreSession()) throw new Error('Invalid or expired session');
        this.$router.push("/");
        toast.success("Login Sucessful!")

      } catch ( error ) {
        toast.error(error.message)
      }
    },
    logout() {
      this.clearSession();
      this.$router.push("/");
      toast.info("You have been logged out!")
    }
  },
});
