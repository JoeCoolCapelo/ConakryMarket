-- Unicité du nom de formule sans tenir compte de la casse (formules_nom_key reste sensible à la casse).
CREATE UNIQUE INDEX formules_nom_lower_key ON formules (lower(nom));
