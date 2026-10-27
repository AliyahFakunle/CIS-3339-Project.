// F4: authentication runs first so guests go to login and viewers go home.
export function protectRoute(to, user) {
  if ((to.meta.requiresAuth || to.meta.requiresEditor) && !user.isLoggedIn) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  if (to.meta.requiresEditor && user.role !== 'editor') return { path: '/' }
}
