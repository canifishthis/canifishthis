import ExpoModulesCore
import Foundation

/*
 * (T1415) ONE MAPBOX SATELLITE TILE, ASKED WITH THE BUILD'S TOKEN, on iOS (the Kotlin half says why; `@app/map/imagery-status`
 * types it). The token is the `MBXAccessToken` Info.plist key the Maps SDK reads (T1155); it is added to the tile URL here
 * and only the HTTP status goes back to JavaScript. The token and the URL it was added to are never logged or returned.
 *
 *   status(url, timeoutMs)  one GET, no cache; the status, or 0 when nothing answered (the network, a timeout). Rejects
 *                           ERR_IMAGERY_PROBE_TOKEN when the build holds no token or the URL is not an api.mapbox.com one.
 */
private let MAPBOX = "https://api.mapbox.com/"

private final class TokenRefused: GenericException<String> {
  override var code: String { "ERR_IMAGERY_PROBE_TOKEN" }
  override var reason: String { param }
}

public class ImageryProbeModule: Module {
  private lazy var session: URLSession = {
    let c = URLSessionConfiguration.ephemeral
    c.requestCachePolicy = .reloadIgnoringLocalCacheData
    c.urlCache = nil
    return URLSession(configuration: c)
  }()

  public func definition() -> ModuleDefinition {
    Name("ImageryProbe")

    AsyncFunction("status") { (url: String, timeoutMs: Int, promise: Promise) in
      guard url.hasPrefix(MAPBOX) else {
        promise.reject(TokenRefused("the probe sends the token to \(MAPBOX) only")); return
      }
      let token = (Bundle.main.object(forInfoDictionaryKey: "MBXAccessToken") as? String ?? "")
        .trimmingCharacters(in: .whitespacesAndNewlines)
      guard !token.isEmpty, var parts = URLComponents(string: url) else {
        promise.reject(TokenRefused("this build holds no Mapbox token")); return
      }
      parts.queryItems = (parts.queryItems ?? []) + [URLQueryItem(name: "access_token", value: token)]
      guard let full = parts.url else {
        promise.reject(TokenRefused("the probe URL could not be made")); return
      }
      var req = URLRequest(url: full, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: Double(timeoutMs) / 1000)
      req.httpMethod = "GET"
      // the error is not passed on: its description may carry the URL, and with it the token
      self.session.dataTask(with: req) { _, response, _ in
        promise.resolve((response as? HTTPURLResponse)?.statusCode ?? 0)
      }.resume()
    }
  }
}
