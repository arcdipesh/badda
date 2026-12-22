import WebKit
import XCTest
@testable import Badda

/// Drives the real app in a simulator, with the web app it carries inside.
@MainActor
final class BaddaTests: XCTestCase {
    private var page: Page {
        let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first!
        return scene.windows.compactMap { $0.rootViewController as? Page }.first!
    }

    private func run(_ script: String) async throws -> Any? {
        try await page.web.callAsyncJavaScript(script, contentWorld: .page)
    }

    /// Waits for something to be true on the page, for up to a minute: the Macs that run this are slow.
    private func until(_ condition: String, _ why: String) async throws {
        for _ in 0..<240 {
            if try await run("return !!(\(condition))") as? Bool == true { return }
            try await Task.sleep(for: .milliseconds(250))
        }
        let text = try await run("return location.href + ' | ' + document.body.innerText.slice(0, 500)")
        XCTFail("\(why). The page says: \(text ?? "nothing")")
    }

    private func ask(_ words: String) async throws {
        _ = try await run("location.hash = '#/'")
        try await until("document.querySelector('.hello input')", "the home page did not open")
        _ = try await run("""
            const box = document.querySelector('.hello input');
            box.value = \(String(decoding: try JSONEncoder().encode(words), as: UTF8.self));
            box.dispatchEvent(new Event('input', { bubbles: true }));
            await new Promise((done) => setTimeout(done, 50));
            box.form.requestSubmit();
            """)
    }

    func test1OpensAsAnInstalledApp() async throws {
        try await until("document.querySelector('.tools a')", "the tools did not show")
        let facts = try await run("""
            return { secure: isSecureContext, lock: !!crypto.subtle, installed: navigator.standalone, camera: !!navigator.mediaDevices, wasm: typeof WebAssembly }
            """) as? [String: Any]
        print("facts:", facts ?? [:])
        XCTAssertEqual(facts?["secure"] as? Bool, true)
        XCTAssertEqual(facts?["lock"] as? Bool, true)
        XCTAssertEqual(facts?["installed"] as? Bool, true)
        _ = try await run("location.hash = '#/settings'")
        try await until("document.body.innerText.includes('Badda is installed on this device.')", "it should know that it is installed")
    }

    func test2AnswersARequest() async throws {
        try await ask("bagh chal")
        try await until("document.querySelectorAll('.board .tiger').length === 4", "the game did not open")
        try await ask("12 15 18 20 ko average")
        try await until("document.querySelector('.finding')?.textContent.includes('16.25')", "statistics did not answer")
    }

    func test3MakesAPhotoSmallerWithWebAssembly() async throws {
        let picture = UIGraphicsImageRenderer(size: CGSize(width: 1200, height: 900)).jpegData(withCompressionQuality: 1) { context in
            for x in stride(from: 0, to: 1200, by: 12) {
                for y in stride(from: 0, to: 900, by: 12) {
                    UIColor(hue: CGFloat((x * 7 + y * 13) % 360) / 360, saturation: 0.7, brightness: 0.9, alpha: 1).setFill()
                    context.fill(CGRect(x: x, y: y, width: 12, height: 12))
                }
            }
        }
        XCTAssertGreaterThan(picture.count, 60 * 1024, "the test photo is too small to prove anything")
        let file = FileManager.default.temporaryDirectory.appendingPathComponent("मेरो photo.jpg")
        try picture.write(to: file)
        page.open([file])
        try await until("document.querySelector('.desk')?.textContent.includes('मेरो photo.jpg')", "the file did not arrive")
        _ = try await run("[...document.querySelectorAll('.chips button')].find((b) => b.textContent.includes('200 KB')).click()")
        // The first pass is for 200 KB. "Apply again" stays off until it is done.
        try await until("document.querySelector('main figure img')", "the photo tool did not finish")
        _ = try await run("""
            const limit = [...document.querySelectorAll('.field')].find((f) => f.textContent.includes('Size limit in KB')).querySelector('input');
            limit.value = '40';
            limit.dispatchEvent(new Event('input', { bubbles: true }));
            limit.dispatchEvent(new Event('change', { bubbles: true }));
            await new Promise((done) => setTimeout(done, 100));
            [...document.querySelectorAll('main button')].find((b) => b.textContent.includes('Apply again')).click();
            await new Promise((done) => setTimeout(done, 100));
            """)
        try await until("document.querySelector('main figure img')", "no smaller photo came out")
        let size = try await run("return (await (await fetch(document.querySelector('main figure img').src)).blob()).size") as? Int
        print("facts: photo", picture.count, "->", size ?? 0)
        let facts = try await run("return document.querySelector('main figure').innerText") as? String
        XCTAssertTrue(facts?.contains("jSquash") == true, "made by something else: \(facts ?? "")")
        XCTAssertLessThanOrEqual(size ?? .max, 40 * 1024)
        XCTAssertGreaterThan(size ?? 0, 1024)
    }

    func test4CarriesItsBigFiles() async throws {
        for path in ["/ocr/nep.traineddata.gz", "/cutout/u2netp.onnx", "/nepali/words.txt"] {
            let size = try await run("const r = await fetch('\(path)'); return r.ok ? (await r.arrayBuffer()).byteLength : 0") as? Int
            XCTAssertGreaterThan(size ?? 0, 10_000, path)
        }
        let outside = try await run("return (await fetch('/%2e%2e/Info.plist')).status") as? Int
        XCTAssertEqual(outside, 404)
    }
}
