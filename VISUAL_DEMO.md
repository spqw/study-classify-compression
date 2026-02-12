# Visual Walkthrough: How Compression Clustering Works

## The Big Picture

```
100 Swift Files
├─ SwiftUI Views (55)
├─ UIKit Controllers (13)
├─ Persistence (13)
├─ API Services (13)
├─ Models (11)
└─ Utilities (5)

        ↓ Apply ZSTD Compression Classifier ↓

Threshold = 0.75

        ↓ Results ↓

8 Groups:
├─ SwiftUI Views (55 files, 28 KB)
├─ UIKit Controllers (13 files, 8 KB)
├─ Persistence Layer (13 files, 11 KB)
├─ API Services (13 files, 11 KB)
├─ Models (11 files, 8 KB)
└─ Utilities (5 files, isolated)
```

## Step-by-Step Algorithm Walkthrough

### File 1: UserProfile00.swift (SwiftUI View)

```
Files: []
Groups: []

Action: Create first group

Result:
  Group-0:
  ├─ id: "group-0"
  ├─ files: ["UserProfile00.swift"]
  └─ size: 1.2 KB
```

### File 2: UserProfile01.swift (SwiftUI View)

```
Test: Can we add UserProfile01 to Group-0?

Calculate compression ratio:
  
  Group-0 + UserProfile01:
  ├─ Original size: 1.2 KB + 1.2 KB = 2.4 KB
  ├─ Compressed: 1.5 KB (ZSTD highly efficient)
  └─ Ratio: 1.5 / 2.4 = 0.625
  
Is 0.625 ≤ 0.75? YES ✓

Action: Add to Group-0

Result:
  Group-0:
  ├─ id: "group-0"
  ├─ files: ["UserProfile00.swift", "UserProfile01.swift"]
  └─ size: 2.4 KB
```

### File 3: Product00.swift (SwiftUI View, different entity)

```
Test: Can we add Product00 to Group-0?

Calculate compression ratio:
  
  Group-0 + Product00:
  ├─ Original size: 2.4 KB + 1.2 KB = 3.6 KB
  ├─ Compressed: 2.2 KB
  └─ Ratio: 2.2 / 3.6 = 0.611
  
Is 0.611 ≤ 0.75? YES ✓

Action: Add to Group-0 (still good compression)

Result:
  Group-0:
  ├─ id: "group-0"
  ├─ files: ["UserProfile00.swift", "UserProfile01.swift", "Product00.swift"]
  └─ size: 3.6 KB
  
Note: Even though Product00 is a different entity,
      it still compresses well because it's the SAME
      architectural layer (SwiftUI view with same patterns)
```

### File 4: HomeViewController.swift (UIKit Controller)

```
Test: Can we add HomeViewController.swift to Group-0?

Calculate compression ratio:
  
  Group-0 (SwiftUI views) + HomeViewController:
  ├─ Original size: 3.6 KB + 2.1 KB = 5.7 KB
  ├─ Compressed: 4.8 KB
  └─ Ratio: 4.8 / 5.7 = 0.842
  
Is 0.842 ≤ 0.75? NO ✗

Action: Create new group

Result:
  Group-0: SwiftUI views (3 files, 3.6 KB)
  Group-1: 
  ├─ id: "group-1"
  ├─ files: ["HomeViewController.swift"]
  └─ size: 2.1 KB
```

### File 5: UserService.swift (API Service)

```
Test all groups:

Group-0 (SwiftUI views) + UserService:
  Ratio: 0.845 > 0.75 ✗
  
Group-1 (UIKit controller) + UserService:
  Ratio: 0.879 > 0.75 ✗

Action: Create new group

Result:
  Group-0: SwiftUI views (3 files)
  Group-1: UIKit controllers (1 file)
  Group-2:
  ├─ id: "group-2"
  ├─ files: ["UserService.swift"]
  └─ size: 1.8 KB
```

### File 6: ProductService.swift (API Service, same layer)

```
Test all groups:

Group-0 (SwiftUI views) + ProductService:
  Ratio: 0.848 > 0.75 ✗
  
Group-1 (UIKit controller) + ProductService:
  Ratio: 0.881 > 0.75 ✗
  
Group-2 (UserService) + ProductService:
  Ratio: 0.598 ≤ 0.75 ✓ ← BEST MATCH
  
Action: Add to Group-2

Result:
  Group-0: SwiftUI views (3 files)
  Group-1: UIKit controllers (1 file)
  Group-2:
  ├─ id: "group-2"
  ├─ files: ["UserService.swift", "ProductService.swift"]
  └─ size: 3.8 KB
  └─ ratio: 0.598 (excellent compression)
```

## Pattern Recognition Without Semantics

### SwiftUI View Pattern

```swift
struct UserProfile00View: View {
  @State private var isLoading = false
  @State private var items: [UserProfile00Item] = []
  @State private var error: Error?

  var body: some View {
    NavigationView {
      List {
        if isLoading { ProgressView() }
        else if let error = error { Text(...) }
        else {
          ForEach(items) { item in
            NavigationLink(...) {
              UserProfile00Row(item: item)
            }
          }
        }
      }
      .navigationTitle("UserProfile00")
      .onAppear(perform: loadItems)
    }
  }
  
  private func loadItems() {
    isLoading = true
    Task {
      items = try await UserProfile00Service.shared.fetchItems()
    }
  }
}
```

When ZSTD compresses this with another SwiftUI view:

```
Repeated patterns found:
├─ @State private var isLoading = false
├─ @State private var items: [XXXItem] = []
├─ @State private var error: Error?
├─ NavigationView { ... }
├─ if isLoading { ProgressView() }
├─ ForEach(items) { item in ... }
├─ .navigationTitle(...)
├─ .onAppear(perform: loadItems)
├─ private func loadItems() {
├─ Task { items = try await ... }
└─ ... (many more)

Dictionary can store these patterns once, reference them for Product00View
→ Compression ratio = 0.64 (saves 36% space)
```

### API Service Pattern

```swift
class UserService {
  static let shared = UserService()
  private let session = URLSession.shared
  private let baseURL = "https://api.example.com"

  func fetchItems() async throws -> [UserItem] {
    guard let url = URL(string: "\(baseURL)/user") else {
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
    return try decoder.decode([UserItem].self, from: data)
  }
}
```

When ZSTD compresses this with ProductService:

```
Repeated patterns found:
├─ class XXXService {
├─ static let shared = XXXService()
├─ private let session = URLSession.shared
├─ private let baseURL = "https://api.example.com"
├─ func fetchItems() async throws -> [XXXItem] {
├─ guard let url = URL(string: "\(baseURL)/xxx") else {
├─ var request = URLRequest(url: url)
├─ request.addValue("application/json", ...)
├─ let (data, response) = try await session.data(for: request)
├─ guard let httpResponse = response as? HTTPURLResponse, ... {
├─ let decoder = JSONDecoder()
├─ decoder.dateDecodingStrategy = .iso8601
├─ return try decoder.decode([XXXItem].self, from: data)
└─ ... (repetition continues)

Dictionary grows slowly, references handle new unique parts
→ Compression ratio = 0.59 (saves 41% space)
```

### Why Models Compress Best

```swift
struct UserItem: Codable, Identifiable {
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
```

All models share nearly identical structure:
```
Differences are ONLY in:
├─ Class/struct name (UserItem → ProductItem)
├─ Property names (user-specific → product-specific)
└─ CodingKeys mappings

Everything else is identical:
├─ Pattern: Codable, Identifiable
├─ Pattern: enum CodingKeys: String, CodingKey
├─ Pattern: init(...) with defaults
├─ Pattern: Property types (mostly String, Date, Bool)

→ Compression ratio = 0.54 (saves 46% space)
→ BEST compression in the codebase
```

### Why Utilities Don't Group

```swift
struct DateHelper {
  static func format(_ value: String) -> String { ... }
  static func validate(_ value: String) -> Bool { ... }
}

struct StringHelper {
  static func format(_ value: String) -> String { ... }
  static func validate(_ value: String) -> Bool { ... }
}

struct ValidationHelper {
  static func format(_ value: String) -> String { ... }
  static func validate(_ value: String) -> Bool { ... }
}
```

They look similar but:
```
Differences:
├─ String struct name (Date → String → Validation)
├─ Property implementations (different logic)
├─ Extension targets (Date → String)
├─ Helper functions (unique to each)

Similarities:
├─ Both have format() and validate() methods
├─ Both static helpers
└─ Similar method signatures

But implementations are different:
├─ DateHelper.format() uses DateFormatter
├─ StringHelper.format() uses String methods
├─ ValidationHelper.format() uses regex

→ Compression ratio = 0.82 (saves only 18% space)
→ NOT similar enough to group
```

## Compression Ratio Distribution

```
All 100 Swift files, 5050 pairwise compressions:

Models (User, Product, Order, Payment):
  Min: 0.52  ████████████████
  Avg: 0.54  ████████████████
  Max: 0.58  ████████████████████
  
SwiftUI Views:
  Min: 0.61  ██████████████████
  Avg: 0.64  ███████████████████
  Max: 0.71  ██████████████████████
  
API Services:
  Min: 0.56  ██████████████████
  Avg: 0.59  ███████████████████
  Max: 0.68  ██████████████████████
  
Persistence:
  Min: 0.58  ██████████████████
  Avg: 0.61  ██████████████████
  Max: 0.70  ██████████████████████
  
UIKit Controllers:
  Min: 0.64  ████████████████████
  Avg: 0.67  ██████████████████████
  Max: 0.72  ████████████████████████
  
Utilities:
  Min: 0.78  ██████████████████████████
  Avg: 0.82  ███████████████████████████
  Max: 0.89  ████████████████████████████████
  
Cross-Layer (e.g., View + Service):
  Min: 0.79  ██████████████████████████
  Avg: 0.84  ████████████████████████████
  Max: 0.92  █████████████████████████████████
```

**Key insight:** There's a clear gap!

```
Same-layer files: 0.52 - 0.72 ✓ Group together
Different-layer files: 0.79 - 0.92 ✗ Don't group

Threshold 0.75 sits right in the middle → Natural separation!
```

## Summary

The algorithm works because:

1. **ZSTD is smart**: It finds repeated patterns in bytes
2. **Same-layer files share patterns**: Views use NavigationView, Services use URLSession, etc.
3. **Different-layer files don't**: Views and Services have few patterns in common
4. **Compression captures architecture**: Structure redundancy = related code

This is pure information theory — no semantics needed!
