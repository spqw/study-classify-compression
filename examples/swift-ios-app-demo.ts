import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { CompressionClassifier } from '../src/classifier';

/**
 * Generate synthetic Swift iOS app files across different architectural layers
 * 
 * Categories:
 * - Views (SwiftUI components)
 * - ViewControllers (UIKit controllers)
 * - Persistence (Core Data, UserDefaults)
 * - APIServices (Network layer)
 * - Models (Data structures)
 * - Utilities (Helpers)
 */

const TEMPLATES = {
  view: (name: string, i: number) => `
import SwiftUI

struct ${name}View: View {
  @State private var isLoading = false
  @State private var items: [${name}Item] = []
  @State private var error: Error?

  var body: some View {
    NavigationView {
      List {
        if isLoading {
          ProgressView()
        } else if let error = error {
          Text("Error: \\(error.localizedDescription)")
        } else {
          ForEach(items) { item in
            NavigationLink(destination: ${name}DetailView(item: item)) {
              ${name}Row(item: item)
            }
          }
        }
      }
      .navigationTitle("${name}")
      .onAppear(perform: loadItems)
    }
  }

  private func loadItems() {
    isLoading = true
    Task {
      do {
        items = try await ${name}Service.shared.fetchItems()
      } catch {
        self.error = error
      }
      isLoading = false
    }
  }
}

#Preview {
  ${name}View()
}
`,

  viewController: (name: string, i: number) => `
import UIKit

class ${name}ViewController: UIViewController {
  @IBOutlet weak var tableView: UITableView!
  @IBOutlet weak var loadingView: UIActivityIndicatorView!

  var items: [${name}Item] = []
  var dataSource: ${name}DataSource?

  override func viewDidLoad() {
    super.viewDidLoad()
    setupTableView()
    loadItems()
  }

  private func setupTableView() {
    tableView.delegate = self
    tableView.dataSource = self
    tableView.register(${name}TableViewCell.self, forCellReuseIdentifier: "${name}Cell")
  }

  private func loadItems() {
    loadingView.startAnimating()
    Task {
      do {
        items = try await ${name}Service.shared.fetchItems()
        tableView.reloadData()
      } catch {
        showError(error)
      }
      loadingView.stopAnimating()
    }
  }

  override func prepare(for segue: UIStoryboardSegue, sender: Any?) {
    if segue.identifier == "show${name}Detail" {
      if let destinationVC = segue.destination as? ${name}DetailViewController,
         let selectedIndexPath = tableView.indexPathForSelectedRow {
        destinationVC.item = items[selectedIndexPath.row]
      }
    }
  }

  private func showError(_ error: Error) {
    let alert = UIAlertController(title: "Error", message: error.localizedDescription, preferredStyle: .alert)
    alert.addAction(UIAlertAction(title: "OK", style: .default))
    present(alert, animated: true)
  }
}

extension ${name}ViewController: UITableViewDataSource {
  func tableView(_ tableView: UITableView, numberOfRowsInSection section: Int) -> Int {
    return items.count
  }

  func tableView(_ tableView: UITableView, cellForRowAt indexPath: IndexPath) -> UITableViewCell {
    let cell = tableView.dequeueReusableCell(withIdentifier: "${name}Cell", for: indexPath) as! ${name}TableViewCell
    cell.configure(with: items[indexPath.row])
    return cell
  }
}

extension ${name}ViewController: UITableViewDelegate {
  func tableView(_ tableView: UITableView, didSelectRowAt indexPath: IndexPath) {
    performSegue(withIdentifier: "show${name}Detail", sender: self)
  }
}
`,

  persistence: (name: string, i: number) => `
import CoreData

class ${name}PersistenceManager {
  static let shared = ${name}PersistenceManager()

  let container: NSPersistentContainer

  init() {
    container = NSPersistentContainer(name: "${name}Model")
    container.loadPersistentStores { _, error in
      if let error = error {
        fatalError("Failed to load persistent stores: \\(error)")
      }
    }
  }

  func save${name}(_ item: ${name}Item) throws {
    let context = container.viewContext
    let entity = NSEntityDescription.insertNewObject(forEntityName: "${name}Entity", into: context)
    entity.setValue(item.id, forKey: "id")
    entity.setValue(item.name, forKey: "name")
    entity.setValue(item.timestamp, forKey: "timestamp")
    try context.save()
  }

  func fetch${name}s() throws -> [${name}Item] {
    let context = container.viewContext
    let request = NSFetchRequest<NSManagedObject>(entityName: "${name}Entity")
    request.sortDescriptors = [NSSortDescriptor(keyPath: \\${name}Entity.timestamp, ascending: false)]
    let results = try context.fetch(request)
    return results.map { obj in
      ${name}Item(
        id: obj.value(forKey: "id") as? String ?? "",
        name: obj.value(forKey: "name") as? String ?? "",
        timestamp: obj.value(forKey: "timestamp") as? Date ?? Date()
      )
    }
  }

  func delete${name}(_ id: String) throws {
    let context = container.viewContext
    let request = NSFetchRequest<NSManagedObject>(entityName: "${name}Entity")
    request.predicate = NSPredicate(format: "id == %@", id)
    let results = try context.fetch(request)
    results.forEach { context.delete(\$0) }
    try context.save()
  }

  func deleteAll${name}s() throws {
    let context = container.viewContext
    let request = NSFetchRequest<NSFetchRequestExpression>(entityName: "${name}Entity")
    let deleteRequest = NSBatchDeleteRequest(fetchRequest: request as! NSFetchRequest<NSFetchRequestExpression>)
    try context.execute(deleteRequest)
    try context.save()
  }
}
`,

  apiService: (name: string, i: number) => `
import Foundation

class ${name}Service {
  static let shared = ${name}Service()

  private let session = URLSession.shared
  private let baseURL = "https://api.example.com"

  func fetchItems() async throws -> [${name}Item] {
    guard let url = URL(string: "\\(baseURL)/${name.lowercased()}") else {
      throw APIError.invalidURL
    }
    
    var request = URLRequest(url: url)
    request.addValue("application/json", forHTTPHeaderField: "Content-Type")
    
    let (data, response) = try await session.data(for: request)
    
    guard let httpResponse = response as? HTTPURLResponse,
          httpResponse.statusCode == 200 else {
      throw APIError.invalidResponse
    }
    
    let decoder = JSONDecoder()
    decoder.dateDecodingStrategy = .iso8601
    let items = try decoder.decode([${name}Item].self, from: data)
    return items
  }

  func fetchItem(id: String) async throws -> ${name}Item {
    guard let url = URL(string: "\\(baseURL)/${name.lowercased()}/\\(id)") else {
      throw APIError.invalidURL
    }
    
    let (data, response) = try await session.data(from: url)
    
    guard let httpResponse = response as? HTTPURLResponse,
          httpResponse.statusCode == 200 else {
      throw APIError.invalidResponse
    }
    
    let decoder = JSONDecoder()
    decoder.dateDecodingStrategy = .iso8601
    let item = try decoder.decode(${name}Item.self, from: data)
    return item
  }

  func create${name}(_ item: ${name}Item) async throws -> ${name}Item {
    guard let url = URL(string: "\\(baseURL)/${name.lowercased()}") else {
      throw APIError.invalidURL
    }
    
    var request = URLRequest(url: url)
    request.httpMethod = "POST"
    request.addValue("application/json", forHTTPHeaderField: "Content-Type")
    
    let encoder = JSONEncoder()
    encoder.dateEncodingStrategy = .iso8601
    request.httpBody = try encoder.encode(item)
    
    let (data, response) = try await session.data(for: request)
    
    guard let httpResponse = response as? HTTPURLResponse,
          httpResponse.statusCode == 201 else {
      throw APIError.invalidResponse
    }
    
    let decoder = JSONDecoder()
    decoder.dateDecodingStrategy = .iso8601
    let createdItem = try decoder.decode(${name}Item.self, from: data)
    return createdItem
  }
}

enum APIError: Error {
  case invalidURL
  case invalidResponse
  case decodingError
}
`,

  model: (name: string, i: number) => `
import Foundation

struct ${name}Item: Codable, Identifiable {
  let id: String
  let name: String
  let description: String?
  let timestamp: Date
  let isActive: Bool
  
  enum CodingKeys: String, CodingKey {
    case id
    case name
    case description
    case timestamp = "created_at"
    case isActive = "is_active"
  }
  
  init(id: String, name: String, description: String? = nil, 
       timestamp: Date = Date(), isActive: Bool = true) {
    self.id = id
    self.name = name
    self.description = description
    self.timestamp = timestamp
    self.isActive = isActive
  }
}

extension ${name}Item {
  static var preview: ${name}Item {
    ${name}Item(
      id: UUID().uuidString,
      name: "Sample ${name}",
      description: "A sample ${name} for preview",
      timestamp: Date(),
      isActive: true
    )
  }
  
  static var previewItems: [${name}Item] {
    (0..<5).map { i in
      ${name}Item(
        id: UUID().uuidString,
        name: "Sample ${name} \\(i+1)",
        description: "Description for sample \\(i+1)",
        timestamp: Date().addingTimeInterval(-TimeInterval(i * 3600))
      )
    }
  }
}
`,

  utility: (name: string, i: number) => `
import Foundation

struct ${name}Helper {
  static func format(_ value: String) -> String {
    return value.trimmingCharacters(in: .whitespaces).lowercased()
  }
  
  static func validate(_ value: String) -> Bool {
    let trimmed = value.trimmingCharacters(in: .whitespaces)
    return !trimmed.isEmpty && trimmed.count >= 3
  }
  
  static func parse(_ jsonString: String) throws -> [String: Any] {
    guard let data = jsonString.data(using: .utf8) else {
      throw ParseError.invalidEncoding
    }
    
    guard let json = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
      throw ParseError.invalidJSON
    }
    
    return json
  }
  
  static func serialize(_ dict: [String: Any]) throws -> String {
    let data = try JSONSerialization.data(withJSONObject: dict, options: .prettyPrinted)
    guard let jsonString = String(data: data, encoding: .utf8) else {
      throw ParseError.invalidEncoding
    }
    return jsonString
  }
}

enum ParseError: Error {
  case invalidEncoding
  case invalidJSON
}

extension Date {
  func ${name.lowercased()}Formatted() -> String {
    let formatter = DateFormatter()
    formatter.dateStyle = .medium
    formatter.timeStyle = .short
    return formatter.string(from: self)
  }
}

extension String {
  var ${name.lowercased()}SafeValue: String {
    return ${name}Helper.format(self)
  }
  
  var ${name.lowercased()}IsValid: Bool {
    return ${name}Helper.validate(self)
  }
}
`,
};

type TemplateKey = keyof typeof TEMPLATES;

function generateSwiftFiles(count: number = 100): { name: string; content: string }[] {
  const files: { name: string; content: string }[] = [];
  
  const categories = [
    { prefix: 'UserProfile', template: 'view' as TemplateKey, count: 15 },
    { prefix: 'Product', template: 'view' as TemplateKey, count: 15 },
    { prefix: 'Order', template: 'view' as TemplateKey, count: 10 },
    { prefix: 'Payment', template: 'view' as TemplateKey, count: 10 },
    { prefix: 'Cart', template: 'view' as TemplateKey, count: 5 },
    
    { prefix: 'Home', template: 'viewController' as TemplateKey, count: 5 },
    { prefix: 'Profile', template: 'viewController' as TemplateKey, count: 5 },
    { prefix: 'Settings', template: 'viewController' as TemplateKey, count: 3 },
    
    { prefix: 'User', template: 'persistence' as TemplateKey, count: 5 },
    { prefix: 'Product', template: 'persistence' as TemplateKey, count: 5 },
    { prefix: 'Order', template: 'persistence' as TemplateKey, count: 5 },
    { prefix: 'Cache', template: 'persistence' as TemplateKey, count: 3 },
    
    { prefix: 'User', template: 'apiService' as TemplateKey, count: 5 },
    { prefix: 'Product', template: 'apiService' as TemplateKey, count: 5 },
    { prefix: 'Order', template: 'apiService' as TemplateKey, count: 5 },
    { prefix: 'Payment', template: 'apiService' as TemplateKey, count: 3 },
    
    { prefix: 'User', template: 'model' as TemplateKey, count: 3 },
    { prefix: 'Product', template: 'model' as TemplateKey, count: 3 },
    { prefix: 'Order', template: 'model' as TemplateKey, count: 3 },
    { prefix: 'Payment', template: 'model' as TemplateKey, count: 2 },
    
    { prefix: 'Date', template: 'utility' as TemplateKey, count: 3 },
    { prefix: 'String', template: 'utility' as TemplateKey, count: 3 },
    { prefix: 'Validation', template: 'utility' as TemplateKey, count: 3 },
  ];

  let fileIndex = 0;
  for (const category of categories) {
    for (let i = 0; i < category.count; i++) {
      const name = `${category.prefix}${String(i).padStart(2, '0')}`;
      const template = TEMPLATES[category.template];
      const content = template(name, fileIndex);
      files.push({ name: `${name}.swift`, content });
      fileIndex++;
    }
  }

  return files.slice(0, count);
}

async function runDemo() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'swift-classify-'));
  console.log(`\n📂 Generated synthetic iOS app structure in: ${tmpDir}\n`);

  // Generate files
  const swiftFiles = generateSwiftFiles(100);
  console.log(`✓ Generating ${swiftFiles.length} Swift files...\n`);

  const filePaths: string[] = [];
  for (const file of swiftFiles) {
    const filePath = path.join(tmpDir, file.name);
    fs.writeFileSync(filePath, file.content);
    filePaths.push(filePath);
  }

  console.log(`✓ Files created\n`);

  // Classify with different thresholds
  const thresholds = [0.70, 0.75, 0.80];

  for (const threshold of thresholds) {
    console.log(`\n${'='.repeat(100)}\nCLASSIFYING WITH THRESHOLD: ${threshold}\n${'='.repeat(100)}\n`);

    const classifier = new CompressionClassifier(threshold);
    const result = classifier.classifyFiles(filePaths);

    console.log(`📊 SUMMARY`);
    console.log(`├─ Total Files: ${result.metadata.totalFiles}`);
    console.log(`├─ Total Groups: ${result.metadata.totalGroups}`);
    console.log(`├─ Avg Group Size: ${result.metadata.avgGroupSize.toFixed(0)} bytes`);
    console.log(`└─ Size: ${(filePaths.reduce((sum, p) => sum + fs.statSync(p).size, 0) / 1024).toFixed(1)} KB\n`);

    // Group by category for analysis
    const grouped = new Map<string, typeof result.groups[0]>();
    for (const group of result.groups) {
      const category = group.files[0].match(/([A-Za-z]+)\d+\.swift/)?.[1] || 'Unknown';
      if (!grouped.has(category)) {
        grouped.set(category, { ...group, files: [] });
      }
      const existing = grouped.get(category)!;
      existing.files.push(...group.files);
    }

    // Show groups organized by category
    const categories = [
      'UserProfile',
      'Product',
      'Order',
      'Payment',
      'Cart',
      'Home',
      'Profile',
      'Settings',
      'User',
      'Cache',
      'Date',
      'String',
      'Validation',
    ];

    for (const category of categories) {
      const files = result.groups
        .filter((g) => g.files.some((f) => f.includes(`${category}00`) || f.includes(`${category}0`) || f.includes(category)))
        .flatMap((g) => g.files);

      if (files.length > 0) {
        const pattern = files[0]?.match(/([A-Za-z]+)/)?.[1] || category;
        const fileType = files[0]?.match(/([A-Z][a-z]+)\.swift/)?.[1] || 'File';
        console.log(
          `📦 ${category.padEnd(15)} → ${files.length} files` +
          (files.length > 1 ? ` (grouped together ✓)` : ` (isolated)`)
        );
      }
    }

    // Show detailed group breakdown
    console.log(`\n📋 DETAILED GROUPS:\n`);
    for (let i = 0; i < result.groups.length; i++) {
      const group = result.groups[i];
      if (group.files.length > 1) {
        const categories = group.files
          .map((f) => f.match(/([A-Za-z]+)\d+\.swift/)?.[1])
          .filter((c, i, a) => a.indexOf(c) === i);
        console.log(`${group.id}: ${group.files.length} files (${categories.join(', ')})`);
      }
    }

    const singletonGroups = result.groups.filter((g) => g.files.length === 1);
    console.log(`\n🔹 ${singletonGroups.length} singleton groups (isolated files)`);
  }

  // Cleanup
  fs.rmSync(tmpDir, { recursive: true });
  console.log(`\n✓ Cleaned up temp directory\n`);
}

if (require.main === module) {
  runDemo().catch(console.error);
}
