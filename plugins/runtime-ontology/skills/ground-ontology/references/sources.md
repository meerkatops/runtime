# Sources: the pages an ontology claim rests on

Each fact below was read from its page on 2026-12-02, and those under "Fields beyond the core" on 2026-12-03. Read the page again before citing it; quote it, do not paraphrase a definition.

## What an ontology is

- Gruber 1993, https://tomgruber.org/writing/ontolingua-kaj-1993.htm and its PDF, https://tomgruber.org/writing/ontolingua-kaj-1993.pdf (Thomas R. Gruber, "A Translation Approach to Portable Ontology Specifications", Knowledge Acquisition 5(2):199-220, 1993).
  - "An ontology is an explicit specification of a conceptualization." (PDF, section 1)
  - "For knowledge-based systems, what 'exists' is exactly that which can be represented." (PDF, section 1)
  - "A specification of a representational vocabulary for a shared domain of discourse — definitions of classes, relations, functions, and other objects — is called an ontology." (abstract)
  - "Every knowledge base, knowledge-based system, or knowledge-level agent is committed to some conceptualization, explicitly or implicitly." (PDF, section 1)

## The open standards

- W3C OWL 2 Overview (Second Edition), https://www.w3.org/TR/owl2-overview/
  - "OWL 2 ontologies provide classes, properties, individuals, and data values and are stored as Semantic Web documents." (Abstract)
  - "OWL 2 ontologies themselves are primarily exchanged as RDF documents." (Abstract)
- W3C OWL 2 Primer (Second Edition), https://www.w3.org/TR/owl2-primer/
  - "In OWL 2, we denote objects as individuals, categories as classes and relations as properties."
  - "Object properties relate objects to objects (like a person to their spouse), while datatype properties assign data values to objects (like an age to a person)."
- W3C RDF 1.1 Concepts and Abstract Syntax, https://www.w3.org/TR/rdf11-concepts/
  - "An RDF graph is a set of RDF triples." An RDF triple has a subject, a predicate and an object. (section 3)
  - "Any IRI or literal denotes something in the world (the 'universe of discourse'). These things are called resources." (section 1.2)
  - "Literals have datatypes that define the range of possible values, such as strings, numbers, and dates." (section 1.2)

## Ontology in a product: objects, links and actions

- Palantir Foundry, Core concepts, https://www.palantir.com/docs/foundry/ontology/core-concepts/
  - "An object type defines an entity or event in an organization. A property defines the object type's characteristics. A link type defines the relationship between two object types. An action type defines how an object type can be modified."
  - "You can think of each object type as analogous to a dataset; an object is an instance of an object type, just as a row is one entry in a dataset."
- Palantir Foundry, Ontology building overview, https://www.palantir.com/docs/foundry/ontology/overview/
  - The Ontology contains "both the semantic elements (objects, properties, links) and kinetic elements (actions, functions, dynamic security)".
- Palantir Foundry, Object types overview, https://www.palantir.com/docs/foundry/object-link-types/object-types-overview/
  - "An object type is the schema definition of a real-world entity or event."
- Palantir Foundry, Link types overview, https://www.palantir.com/docs/foundry/object-link-types/link-types-overview/
  - "A link type is the schema definition of a relationship between two object types."
  - "Links can also exist between two objects of the same type."
- Palantir Foundry, Action types overview, https://www.palantir.com/docs/foundry/action-types/overview/
  - "An action type is the definition of a set of changes or edits to objects, property values, and links that a user can take at once."
  - "An action is a single transaction that changes the properties of one or more objects, based on a user-defined logic."

## Fields beyond the core

Each of these fields (aliases, sameAs, interfaces, rules, inverse, derivedFrom, unique) has an open-standard or product counterpart; the check's own rules about them are this skill's.

- W3C RDF Schema 1.1, https://www.w3.org/TR/rdf11-schema/
  - "rdfs:subClassOf is an instance of rdf:Property that is used to state that all the instances of one class are instances of another." (implements)
  - "rdfs:domain is an instance of rdf:Property that is used to state that any resource that has a given property is an instance of one or more classes." (a field belongs to its object type; a link's via is a field of its from type)
- W3C OWL 2 Primer (Second Edition), https://www.w3.org/TR/owl2-primer/
  - "several constructs in OWL can be used to state that different names refer to the same class, property, or individual" (sameAs, aliases)
  - "the property hasParent can be defined as the inverse property of hasChild" (inverse)
  - `HasKey( :Person () ( :hasSSN ) )`: a key that identifies each individual of a class (unique)
- W3C SHACL, https://www.w3.org/TR/shacl/
  - "SHACL Shapes Constraint Language, a language for validating RDF graphs against a set of conditions." (rules: preconditions and invariants an action is held to)
- W3C SKOS Reference, https://www.w3.org/TR/skos-reference/
  - "The preferred and alternative labels are useful when generating or creating human-readable representations of a knowledge organization system." (aliases)
  - A graph "is not consistent with the SKOS data model" when "there is a clash between the preferred and alternative lexical labels." (an alias names one concept)
- W3C PROV-O, https://www.w3.org/TR/prov-o/
  - "A derivation is a transformation of an entity into another, an update of an entity resulting in a new one, or the construction of a new entity based on a pre-existing entity." (derivedFrom)
- schema.org, sameAs, https://schema.org/sameAs
  - "URL of a reference Web page that unambiguously indicates the item's identity." (sameAs)
- schema.org, Data model, https://schema.org/docs/datamodel.html
  - "We have a set of types, arranged in a multiple inheritance hierarchy where each type may be a sub-class of multiple types."
- Palantir Foundry, Interfaces overview, https://www.palantir.com/docs/foundry/interfaces/interface-overview/
  - "An interface is an Ontology type that describes the shape of an object type and its capabilities."
  - "An interface can be implemented by multiple object types."
- Palantir Foundry, Derived properties, https://www.palantir.com/docs/foundry/object-link-types/derived-properties/
  - "Derived properties are calculated at runtime based on values from linked objects."

## How this skill's words map to the sources

This table is this skill's reading of the pages above, not a quote from any of them.

| This skill | Gruber | OWL 2 / RDF 1.1 | Foundry |
|---|---|---|---|
| object type | class | class | object type |
| field | (none named) | datatype property; a literal with a datatype | property |
| link | relation | object property | link type |
| action | (none) | (none) | action type |
| object | object in the universe of discourse | individual; resource | object |
| interface | (none) | superclass (rdfs:subClassOf) | interface |
| alias | (none) | SKOS altLabel | (none) |
| derivedFrom | (none) | PROV-O wasDerivedFrom | derived property |

The open standards describe what exists and how things relate; they have no word for a change. Actions come from the Foundry pages: a set of changes to objects, property values and links that a person takes at once. That each action also names the fields it reads is this skill's rule (references/rules.md).
