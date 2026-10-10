// Extends app.json. The only addition is an optional base path for the web
// demo, for hosts that serve it from a subfolder (e.g. GitHub Pages serves
// https://<user>.github.io/<repo>/). Set SEVENBAM_WEB_BASE_URL=/<repo> when
// exporting for such a host; leave it unset everywhere else.
module.exports = ({ config }) => {
  const baseUrl = process.env.SEVENBAM_WEB_BASE_URL;
  if (!baseUrl) return config;
  return {
    ...config,
    experiments: { ...config.experiments, baseUrl },
  };
};
