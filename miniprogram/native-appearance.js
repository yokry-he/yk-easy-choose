function applyNativeAppearance(api, { backgroundColor, dark }) {
  api.setNavigationBarColor({ frontColor: dark ? '#ffffff' : '#000000', backgroundColor })
  api.setBackgroundColor?.({ backgroundColor, backgroundColorTop: backgroundColor, backgroundColorBottom: backgroundColor })
}

module.exports = { applyNativeAppearance }
