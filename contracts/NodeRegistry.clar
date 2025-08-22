;; NodeRegistry.clar
;; Manages node registration, staking, resource validation, and reputation for the decentralized cloud platform

;; Constants
(define-constant ERR-UNAUTHORIZED u100)
(define-constant ERR-ALREADY-REGISTERED u101)
(define-constant ERR-INVALID-STAKE u102)
(define-constant ERR-INVALID-RESOURCES u103)
(define-constant ERR-NODE-NOT-FOUND u104)
(define-constant ERR-CONTRACT-PAUSED u105)
(define-constant ERR-INVALID-ADMIN u106)
(define-constant ERR-INVALID-STATUS u107)
(define-constant MIN-STAKE u1000000) ;; 1 STX in microSTX
(define-constant MAX-NODES u1000)
(define-constant MIN-COMPUTE u100) ;; Minimum CPU units (MHz)
(define-constant MIN-STORAGE u1000000) ;; Minimum storage (1 MB in KB)
(define-constant SLASH-PERCENTAGE u10) ;; 10% stake slashing for misbehavior

;; Data Maps
(define-map nodes
  { node-id: principal }
  {
    stake: uint,
    compute: uint,
    storage: uint,
    reputation: uint,
    status: (string-ascii 20),
    last-updated: uint
  }
)

(define-map admins { admin: principal } { active: bool })

;; Data Variables
(define-data-var min-stake uint MIN-STAKE)
(define-data-var contract-paused bool false)
(define-data-var node-count uint u0)

;; Private Functions
(define-private (is-admin (caller principal))
  (default-to false (get active (map-get? admins { admin: caller }))))

(define-private (validate-resources (compute uint) (storage uint))
  (and (>= compute MIN-COMPUTE) (>= storage MIN-STORAGE)))

(define-private (calculate-slash-amount (stake uint))
  (/ (* stake SLASH-PERCENTAGE) u100))

;; Public Functions
(define-public (register-node (stake uint) (compute uint) (storage uint))
  (let
    (
      (node-id tx-sender)
      (existing-node (map-get? nodes { node-id: node-id }))
    )
    (asserts! (not (var-get contract-paused)) (err ERR-CONTRACT-PAUSED))
    (asserts! (is-none existing-node) (err ERR-ALREADY-REGISTERED))
    (asserts! (>= stake (var-get min-stake)) (err ERR-INVALID-STAKE))
    (asserts! (validate-resources compute storage) (err ERR-INVALID-RESOURCES))
    (try! (stx-transfer? stake tx-sender (as-contract tx-sender)))
    (map-set nodes
      { node-id: node-id }
      {
        stake: stake,
        compute: compute,
        storage: storage,
        reputation: u0,
        status: "active",
        last-updated: block-height
      }
    )
    (var-set node-count (+ (var-get node-count) u1))
    (asserts! (<= (var-get node-count) MAX-NODES) (err ERR-INVALID-RESOURCES))
    (ok true)
  )
)

(define-public (update-node-resources (compute uint) (storage uint))
  (let
    (
      (node-id tx-sender)
      (node (map-get? nodes { node-id: node-id }))
    )
    (asserts! (not (var-get contract-paused)) (err ERR-CONTRACT-PAUSED))
    (asserts! (is-some node) (err ERR-NODE-NOT-FOUND))
    (asserts! (validate-resources compute storage) (err ERR-INVALID-RESOURCES))
    (map-set nodes
      { node-id: node-id }
      (merge (unwrap-panic node)
        {
          compute: compute,
          storage: storage,
          last-updated: block-height
        }
      )
    )
    (ok true)
  )
)

(define-public (slash-node (node-id principal))
  (let
    (
      (node (map-get? nodes { node-id: node-id }))
      (caller tx-sender)
    )
    (asserts! (is-admin caller) (err ERR-UNAUTHORIZED))
    (asserts! (is-some node) (err ERR-NODE-NOT-FOUND))
    (let
      (
        (node-data (unwrap-panic node))
        (slash-amount (calculate-slash-amount (get stake node-data)))
        (new-stake (- (get stake node-data) slash-amount))
      )
      (map-set nodes
        { node-id: node-id }
        (merge node-data
          {
            stake: (if (>= new-stake (var-get min-stake)) new-stake u0),
            status: (if (>= new-stake (var-get min-stake)) "active" "suspended"),
            last-updated: block-height
          }
        )
      )
      (if (> slash-amount u0)
        (try! (as-contract (stx-transfer? slash-amount tx-sender (var-get contract-owner))))
        (ok true)
      )
      (ok true)
    )
  )
)

(define-public (add-admin (new-admin principal))
  (let
    (
      (caller tx-sender)
    )
    (asserts! (is-admin caller) (err ERR-UNAUTHORIZED))
    (asserts! (is-none (map-get? admins { admin: new-admin })) (err ERR-ALREADY-REGISTERED))
    (map-set admins { admin: new-admin } { active: true })
    (ok true)
  )
)

(define-public (remove-admin (admin principal))
  (let
    (
      (caller tx-sender)
    )
    (asserts! (is-admin caller) (err ERR-UNAUTHORIZED))
    (asserts! (is-some (map-get? admins { admin: admin })) (err ERR-NODE-NOT-FOUND))
    (map-set admins { admin: admin } { active: false })
    (ok true)
  )
)

(define-public (pause-contract)
  (let
    (
      (caller tx-sender)
    )
    (asserts! (is-admin caller) (err ERR-UNAUTHORIZED))
    (var-set contract-paused true)
    (ok true)
  )
)

(define-public (unpause-contract)
  (let
    (
      (caller tx-sender)
    )
    (asserts! (is-admin caller) (err ERR-UNAUTHORIZED))
    (var-set contract-paused false)
    (ok true)
  )
)

(define-public (update-node-status (node-id principal) (status (string-ascii 20)))
  (let
    (
      (node (map-get? nodes { node-id: node-id }))
      (caller tx-sender)
    )
    (asserts! (is-admin caller) (err ERR-UNAUTHORIZED))
    (asserts! (is-some node) (err ERR-NODE-NOT-FOUND))
    (asserts! (or (is-eq status "active") (is-eq status "suspended") (is-eq status "inactive")) (err ERR-INVALID-STATUS))
    (map-set nodes
      { node-id: node-id }
      (merge (unwrap-panic node)
        {
          status: status,
          last-updated: block-height
        }
      )
    )
    (ok true)
  )
)

(define-public (withdraw-stake)
  (let
    (
      (node-id tx-sender)
      (node (map-get? nodes { node-id: node-id }))
    )
    (asserts! (not (var-get contract-paused)) (err ERR-CONTRACT-PAUSED))
    (asserts! (is-some node) (err ERR-NODE-NOT-FOUND))
    (let
      (
        (node-data (unwrap-panic node))
        (stake (get stake node-data))
      )
      (asserts! (is-eq (get status node-data) "inactive") (err ERR-INVALID-STATUS))
      (try! (as-contract (stx-transfer? stake tx-sender node-id)))
      (map-delete nodes { node-id: node-id })
      (var-set node-count (- (var-get node-count) u1))
      (ok true)
    )
  )
)

;; Read-Only Functions
(define-read-only (get-node-details (node-id principal))
  (map-get? nodes { node-id: node-id })
)

(define-read-only (is-node-registered (node-id principal))
  (is-some (map-get? nodes { node-id: node-id }))
)

(define-read-only (get-min-stake)
  (var-get min-stake)
)

(define-read-only (is-contract-paused)
  (var-get contract-paused)
)

(define-read-only (get-node-count)
  (var-get node-count)
)