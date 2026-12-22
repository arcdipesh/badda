import UniformTypeIdentifiers
import WebKit

/// Serves the web app from inside the app, under badda://app/. Nothing here goes to the internet.
final class Site: NSObject, WKURLSchemeHandler {
    static let scheme = "badda"
    static let home = URL(string: "badda://app/")!

    private let folder = Bundle.main.resourceURL!.appendingPathComponent("site", isDirectory: true).standardizedFileURL
    /// Files from other apps, by the number in their address.
    private var opened: [URL] = []

    /// Copies a file in, because the other app takes it back soon, and returns where the page can fetch it.
    func take(_ file: URL) throws -> [String: String] {
        let allowed = file.startAccessingSecurityScopedResource()
        defer { if allowed { file.stopAccessingSecurityScopedResource() } }
        let place = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.copyItem(at: file, to: place)
        opened.append(place)
        return ["url": "/opened/\(opened.count - 1)", "name": file.lastPathComponent, "type": Self.type(of: file.pathExtension)]
    }

    private static func type(of ending: String) -> String {
        switch ending.lowercased() {
        // Browsers are strict about these.
        case "js", "mjs": return "text/javascript"
        case "wasm": return "application/wasm"
        case "html": return "text/html"
        case let other: return UTType(filenameExtension: other)?.preferredMIMEType ?? "application/octet-stream"
        }
    }

    private func find(_ path: String) -> URL? {
        if path.hasPrefix("/opened/"), let number = Int(path.dropFirst("/opened/".count)) {
            return opened.indices.contains(number) ? opened[number] : nil
        }
        let file = folder.appendingPathComponent(path == "/" ? "index.html" : String(path.dropFirst())).standardizedFileURL
        // Nothing outside the folder, whatever the address says.
        return file.path.hasPrefix(folder.path + "/") ? file : nil
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        guard let file = find(url.path), let data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
            task.didReceive(HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": "text/plain"])!)
            task.didFinish()
            return
        }
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
            "Content-Type": Self.type(of: file.pathExtension), "Content-Length": String(data.count), "Cache-Control": "no-cache",
        ])!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
