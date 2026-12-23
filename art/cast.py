"""Everyone in the hall. Made-up people: no face here is copied from a real one."""
K = lambda **k: k
CAST = dict(
 A=(K(seed=1, stubble=.6), "short", "#a87450", (.012, .010, .009)),
 B=(K(seed=2, w=1.07, jaw=1.14, chin=1.05, nosew=1.12, age=.9, recede=1., stubble=.25, brow=1.15, neck=1.1), "crop", "#8f5e42", (.10, .10, .10)),
 C=(K(seed=3, w=1.02, jaw=1.06, nose=1.1, beard=.75, stubble=.95, brow=1.2, eye=.8), "short", "#94613f", (.011, .009, .008)),
 D=(K(seed=4, w=1.0, jaw=1.1, chin=1.15, nose=1.25, nosew=.88, long=1.05, lips=.75, age=.8, stubble=.3, recede=.6), "part", "#d3a283", (.16, .13, .10)),
 E=(K(seed=5, w=.96, jaw=.95, nosew=1.15, lips=1.15, long=.98, beard=.22, stubble=.9), "wave", "#7a4c33", (.011, .009, .008)),
 F=(K(seed=6, fem=1., w=.95, jaw=.92, chin=.9, nose=.8, nosew=.86, lips=1.15, long=.97, stubble=0, eye=1.02, age=.1, neck=.95, fall="long"), "sleek", "#b98360", (.013, .009, .007)),
 G=(K(seed=7, fem=1., w=.97, jaw=.95, chin=.88, nose=.85, nosew=.92, lips=1.05, stubble=0, eye=.98, age=.3, neck=.97, fall="bob"), "sleek", "#a06a49", (.02, .012, .008)),
 # the two auctioneers
 W=(K(seed=11, fem=1., w=.97, jaw=.97, chin=.92, nose=.9, nosew=.9, lips=1.08, long=.99, stubble=0, eye=.96, age=.3, neck=.95, fall="long"), "sleek", "#b27c59", (.012, .009, .008)),
 M=(K(seed=12, w=1.02, jaw=1.08, chin=1.08, nose=1.12, nosew=.95, lips=.8, age=.85, stubble=.12, recede=.7, brow=1.05), "part", "#cf9d7e", (.2, .19, .18)),
 H=(K(seed=8, w=1.03, jaw=1.08, chin=1.1, brow=1.25, nose=1.05, stubble=.7, bald=1, age=.7), None, "#c08d6b", (.05, .04, .03)))
