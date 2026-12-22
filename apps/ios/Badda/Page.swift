import UIKit
import WebKit

/// One full-screen page with the web app in it, and the few things a web page cannot do by itself on an iPhone.
final class Page: UIViewController, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    private let site = Site()
    private(set) var web: WKWebView!
    private var ready = false
    private var waiting: [[String: String]] = []
    private var saved: [WKDownload: URL] = [:]

    override func loadView() {
        let setup = WKWebViewConfiguration()
        setup.setURLSchemeHandler(site, forURLScheme: Site.scheme)
        setup.allowsInlineMediaPlayback = true
        // Tells the page that it is installed, so it does not offer to install itself.
        setup.userContentController.addUserScript(WKUserScript(
            source: "Object.defineProperty(navigator, 'standalone', { value: true });", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web = WKWebView(frame: .zero, configuration: setup)
        web.navigationDelegate = self
        web.uiDelegate = self
        // The page leaves room for the notch and the home bar itself.
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.isOpaque = false
        web.backgroundColor = UIColor(named: "Page")
        #if DEBUG
        web.isInspectable = true
        #endif
        view = web
        web.load(URLRequest(url: Site.home))
    }

    // MARK: Files from other apps

    func open(_ files: [URL]) {
        loadViewIfNeeded()
        waiting += files.filter(\.isFileURL).compactMap { try? site.take($0) }
        handOver()
    }

    private func handOver() {
        guard ready, !waiting.isEmpty, let data = try? JSONSerialization.data(withJSONObject: waiting) else { return }
        waiting = []
        web.evaluateJavaScript("dispatchEvent(new CustomEvent('badda-opened', { detail: \(String(decoding: data, as: UTF8.self)) }))")
    }

    // MARK: Moving around

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        ready = true
        handOver()
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        if action.shouldPerformDownload { return .download }
        guard let url = action.request.url else { return .cancel }
        if [Site.scheme, "blob", "about", "data"].contains(url.scheme ?? "") { return .allow }
        leave(to: url)
        return .cancel
    }

    /// Links that would open a new tab.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url { leave(to: url) }
        return nil
    }

    private func leave(to url: URL) {
        if ["https", "http", "mailto"].contains(url.scheme ?? "") { UIApplication.shared.open(url) }
    }

    /// iOS stops a page that has used too much memory. Starting again beats a blank screen.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        ready = false
        webView.load(URLRequest(url: Site.home))
    }

    /// iOS itself still asks the person, once. This only keeps the page from asking a second time.
    func webView(_ webView: WKWebView, decideMediaCapturePermissionsFor origin: WKSecurityOrigin, initiatedBy frame: WKFrameInfo, type: WKMediaCaptureType) async -> WKPermissionDecision {
        origin.protocol == Site.scheme ? .grant : .deny
    }

    // MARK: Saving files

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename name: String) async -> URL? {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let file = folder.appendingPathComponent(name)
        saved[download] = file
        return file
    }

    /// The share sheet has "Save to Files" and "Save Image", so the person chooses where it goes.
    func downloadDidFinish(_ download: WKDownload) {
        guard let file = saved.removeValue(forKey: download) else { return }
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 80, width: 1, height: 1)
        present(sheet, animated: true)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        saved.removeValue(forKey: download)
    }
}
