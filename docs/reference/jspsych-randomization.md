# jsPsych.randomization

The jsPsych.randomization module contains methods that are useful for generating random lists of trial variables.

All methods throw an error when their arguments are not valid, such as when a sample is larger than the array it is drawn from or when a weight is missing.

---

## jsPsych.randomization.factorial

```javascript
jsPsych.randomization.factorial(factors, repetitions, unpack)
```

### Parameters

| Parameter   | Type    | Description                              |
| ----------- | ------- | ---------------------------------------- |
| factors     | object  | The `factors` object should contain a property for each different factor. Each property-factor should have a value of an array, with each element of the array corresponding to a level of the factor. Each factor must have at least one level. |
| repetitions | integer | The number of times to repeat each unique combination of the factors in the output sample. |
| unpack      | boolean | If `true` then the output will be an object with a property for each factor in the original `factors` object. The value of each property-factor will be an array containing the levels of the factor in a random order. The order will be consistent across each property-factor (e.g., the first element of each property-factor will specify one unique combination of the factors). If `false`, then the return value will be an array of objects where each property-factor contains only a single value. |

### Return value

The return value depends on the `unpack` parameter. See description of the parameter above, and examples below.

### Description

This method takes a list of factors and their levels, and creates a full factorial design by creating each unique combination of the factors. The returned set of combinations is in a random order.

### Examples

#### Create full factorial design

```javascript
var factors = {
	stimulus: ['a.jpg', 'b.jpg'],
	ms_delay: [100, 200]
}

var full_design = jsPsych.randomization.factorial(factors, 1);

/*
output:
full_design = [
	{stimulus: 'a.jpg', ms_delay: 200},
	{stimulus: 'b.jpg', ms_delay: 200},
	{stimulus: 'b.jpg', ms_delay: 100},
	{stimulus: 'a.jpg', ms_delay: 100},
]
*/
```

#### Create full factorial design with repeats

```javascript
var factors = {
	stimulus: ['a.jpg', 'b.jpg'],
	ms_delay: [100, 200]
}

var full_design = jsPsych.randomization.factorial(factors, 2);

/*
output:
full_design = [
	{stimulus: 'b.jpg', ms_delay: 200},
	{stimulus: 'b.jpg', ms_delay: 100},
	{stimulus: 'b.jpg', ms_delay: 100},
	{stimulus: 'a.jpg', ms_delay: 100},
	{stimulus: 'a.jpg', ms_delay: 200},
	{stimulus: 'b.jpg', ms_delay: 200},
	{stimulus: 'a.jpg', ms_delay: 100},
	{stimulus: 'a.jpg', ms_delay: 200},
]
*/
```

#### Create full factorial design, unpacked

```javascript
var factors = {
	stimulus: ['a.jpg', 'b.jpg'],
	ms_delay: [100, 200]
}

var full_design = jsPsych.randomization.factorial(factors, 1, true);

/*
output:
full_design = {
	stimulus: ['a.jpg','b.jpg','b.jpg','a.jpg'],
	ms_delay: [200, 100, 200, 100]
}
*/
```

---

## jsPsych.randomization.latinSquare

```javascript
jsPsych.randomization.latinSquare(conditions, participant_number)
```

### Parameters

| Parameter          | Type    | Description                              |
| ------------------ | ------- | ---------------------------------------- |
| conditions         | array   | The conditions to put in order. List them in the same order for every participant. |
| participant_number | integer | The number of the participant, which determines the order they get. It can't be negative. See below for how to number participants. |

### Return value

Returns an array with the same elements as `conditions`, in the order for this participant.

### Description

Counterbalances the order of conditions across participants, using a balanced Latin square (also called a Williams design). Across participants:

- Every condition is in every position equally often.
- Every condition directly follows every other condition equally often.

For this to hold, participants must have consecutive numbers, and the number of participants must be a multiple of the number of different orders. This is *n* for an even number of conditions *n*, and 2*n* for an odd number. For example, use a multiple of 4 participants for 4 conditions, and a multiple of 6 participants for 3 conditions. After that many participants, the orders start over.

If the number of conditions is odd and you can only test a multiple of *n* participants, start numbering at 0. Every condition is then still in every position equally often.

This method is not random. The same conditions and participant number always result in the same order, regardless of the [seed](#jspsychrandomizationsetseed). Don't shuffle the conditions separately for each participant, because this would undo the counterbalancing.

jsPsych doesn't know how many participants have taken part, so the number has to come from elsewhere, such as the URL or your server. If some participants drop out or are excluded, the orders are only balanced if you reuse their numbers.

This returns a shallow copy of the array, i.e. modifications to arrays/objects within this array will affect the original. If this is not desired, consider taking a [`deepCopy`](./jspsych-utils.md#jspsychutilsdeepcopy).

### Examples

#### The orders for four conditions

```javascript
for (var i = 0; i < 4; i++) {
  console.log(jsPsych.randomization.latinSquare(['A', 'B', 'C', 'D'], i));
}
// output:
// ['A', 'B', 'D', 'C']
// ['B', 'C', 'A', 'D']
// ['C', 'D', 'B', 'A']
// ['D', 'A', 'C', 'B']
```

#### Choose the order of blocks with a number from the URL

```javascript
// For a URL such as https://example.com/experiment.html?participant=12
var participant_number = parseInt(jsPsych.data.getURLVariable('participant'), 10);

// Each block is a timeline
var blocks = [easy_block, medium_block, hard_block];
var timeline = jsPsych.randomization.latinSquare(blocks, participant_number);
```

---

## jsPsych.randomization.randomID

```javascript
jsPsych.randomization.randomID(length)
```

### Parameters

| Parameter | Type    | Description                             |
| --------- | ------- | --------------------------------------- |
| length    | integer | The length of the randomly generated ID |

### Return value

Returns a string of length `length` where each character is randomly selected from the numbers 0-9 and all lowercase English letters a-z.

### Description

Generates a random string that is likely to be unique. If length is undefined, then the string length is 32.

*Warning: if you call [`setSeed()`](#jspsychrandomizationsetseed) with the same seed for every participant before generating an ID, then all participants will get the same ID. Generate IDs before calling `setSeed()` in this case.*

### Example

```javascript
console.log(jsPsych.randomization.randomID());
// outputs: "t7dwz0e713pc8juuaayyfvpkdd9un239"

console.log(jsPsych.randomization.randomID(8));
// outputs: "3xtpcbck"
```

---

## jsPsych.randomization.randomInt

```javascript
jsPsych.randomization.randomInt(lower, upper)
```

### Parameters

| Parameter | Type    | Description                             |
| --------- | ------- | --------------------------------------- |
| lower    | integer | The smallest value it is possible to generate |
| upper | integer | The largest value it is possible to generate |

### Return value

An integer

### Description

Generates a random integer from `lower` to `upper`, including both. All integers in this range are equally likely. `lower` and `upper` must be integers.

### Example

```javascript
console.log(jsPsych.randomization.randomInt(2,4));
// outputs: 2 or 3 or 4.
```

---

## jsPsych.randomization.randomWords

```javascript
jsPsych.randomization.randomWords(options)
```

### Parameters

| Parameter | Type    | Description                             |
| --------- | ------- | --------------------------------------- |
| options   | object  | An object with the options listed below. Either `exactly` or both `min` and `max` are required. If no object is given, a single word is returned as a string. |

| Option         | Type     | Description                             |
| -------------- | -------- | --------------------------------------- |
| exactly        | integer  | The number of strings to generate |
| min            | integer  | The smallest number of strings to generate |
| max            | integer  | The largest number of strings to generate |
| maxLength      | integer  | The largest number of letters per word. Must be at least 2. |
| wordsPerString | integer  | The number of words in each string. The default is 1. |
| separator      | string   | The text between the words of a string. The default is a space. |
| formatter      | function | A function that is called with each word and its index within its string, and returns the text to use instead |
| join           | string   | If given, the strings are joined into a single string, with this text between them. |

### Return value

An array of strings, or a single string if `join` is given.

### Description

Generates random English words. This is a wrapper for the [random-words package](https://www.npmjs.com/package/random-words). The same word can occur more than once.

### Examples

#### Generate three words

```javascript
var words = jsPsych.randomization.randomWords({exactly: 3});
// output: words = ['steady', 'group', 'honor']
```

#### Generate a string of two to five words

```javascript
var text = jsPsych.randomization.randomWords({min: 2, max: 5, join: ' '});
// output: text = 'table drive swept'
```

---

## jsPsych.randomization.repeat

```javascript
jsPsych.randomization.repeat(array, repetitions, unpack)
```

### Parameters

| Parameter   | Type             | Description                              |
| ----------- | ---------------- | ---------------------------------------- |
| array       | array            | The array of values to randomize & repeat. A value that is not an array is treated as an array with one element. |
| repetitions | integer or array | The number of times to repeat each element of the `array` in the final sample. If this parameter is defined as an integer, then each element of `array` is repeated the same number of times. This parameter can also be an array of the same length as `array`, in which case each element of `array` will be repeated the number of times defined in the corresponding position of the `repetitions` array. |
| unpack      | boolean          | If each element of `array` is an object with an equivalent set of properties, then setting `unpack` to `true` will make the return value an object with a property for each of the unique properties among the elements of the `array`. Each property in the output object will be an array containing the values for that property in the randomized order. The order will be consistent across properties. If an element lacks one of the properties, the array for that property will contain `undefined` in its place. If this is `false` then the output is just an array containing a randomized order of the original `array` elements. |

### Return value

The return value depends on the `unpack` parameter. See description of the parameter above, and examples below.

### Description

This method takes an array of values and generates a new random order of the array, with the option of repeating each element of the array a specified number of times.

If the array elements are objects with the same set of properties, then this method can optionally return a single object where each property is a randomized order of the properties defined in the original set of objects. This is useful for randomizing sets of parameters that are used to define a jsPsych block.

Elements that are arrays or plain objects are copied, so that each repetition is a separate array or object. These are shallow copies, i.e. modifications to arrays/objects nested within an element will affect the original and its other repetitions. Any other elements, such as dates or DOM elements, are not copied. If you need independent copies of nested values, consider taking a [`deepCopy`](./jspsych-utils.md#jspsychutilsdeepcopy).

### Examples

#### Shuffle an array, no repeats

```javascript
var myArray = [1,2,3,4,5];
var shuffledArray = jsPsych.randomization.repeat(myArray, 1);
// output: shuffledArray = [3,2,4,1,5]
```

#### Shuffle an array with repeats

```javascript
var myArray = [1,2,3,4,5];
var shuffledArray = jsPsych.randomization.repeat(myArray, 2);
// output: shuffledArray = [1,3,4,2,2,4,5,1,5,3]
```

#### Shuffle an array of objects

```javascript
var trial1 = {
	stimulus: 'img/faceA.jpg',
	correct_key: 'p',
	person_name: 'Joe'
}

var trial2 = {
	stimulus: 'img/faceB.jpg',
	correct_key: 'p',
	person_name: 'Fred'
}

var trial3 = {
	stimulus: 'img/faceC.jpg',
	correct_key: 'q',
	person_name: 'Mary'
}

var myArray = [ trial1, trial2, trial3 ];
var shuffledArray = jsPsych.randomization.repeat(myArray, 2);

// output: shuffledArray = [ trial1, trial3, trial3, trial2, trial1, trial2 ]
```

#### Shuffle an array of objects, with unpack

```javascript
var trial1 = {
	stimulus: 'img/faceA.jpg',
	correct_key: 'p',
	person_name: 'Joe'
}

var trial2 = {
	stimulus: 'img/faceB.jpg',
	correct_key: 'p',
	person_name: 'Fred'
}

var trial3 = {
	stimulus: 'img/faceC.jpg',
	correct_key: 'q',
	person_name: 'Mary'
}

var myArray = [ trial1, trial2, trial3 ];
var shuffledArray = jsPsych.randomization.repeat(myArray, 2, true);

/*
output: shuffledArray = {
	stimulus: ['img/faceB.jpg','img/faceA.jpg','img/faceC.jpg','img/faceA.jpg','img/faceC.jpg','img/faceB.jpg'],
	correct_key: ['p', 'p', 'q', 'p', 'q', 'p'],
	person_name: ['Fred', 'Joe', 'Mary', 'Joe', 'Mary', 'Fred']
}
*/
```

---

## jsPsych.randomization.sampleBernoulli

```javascript
jsPsych.randomization.sampleBernoulli(p)
```

### Parameters

| Parameter  | Type    | Description                              |
| ---------- | ------- | ---------------------------------------- |
| p       | number   | Probability of sampling 1 |


### Return value

Returns 0 with probability `1-p` and 1 with probability `p`.

### Description

Generates a random sample from a Bernoulli distribution.

### Examples

#### Sample a value

```javascript
if(jsPsych.randomization.sampleBernoulli(0.8)){
	// this happens 80% of the time
} else {
	// this happens 20% of the time
}
```

---

## jsPsych.randomization.sampleExGaussian

```javascript
jsPsych.randomization.sampleExGaussian(mean, standard_deviation, rate, positive=false)
```

### Parameters

| Parameter  | Type    | Description                              |
| ---------- | ------- | ---------------------------------------- |
| mean       | number   | Mean of the normal distribution component of the exGaussian |
| standard_deviation | number | Standard deviation of the normal distribution component of the exGaussian |
| rate    | number   | Rate of the exponential distribution component of the exGaussian |
| positive | bool | If `true` sample will be constrained to > 0. An error is thrown if the other parameters make positive values next to impossible. |

### Return value

A random sample from the distribution

### Description

Generates a random sample from an exponentially modified Gaussian distribution.

### Examples

#### Sample a value

```javascript
var rand_sample_exg = jsPsych.randomization.sampleExGaussian(500, 100, 0.01);
```

---

## jsPsych.randomization.sampleExponential

```javascript
jsPsych.randomization.sampleExponential(rate)
```

### Parameters

| Parameter  | Type    | Description                              |
| ---------- | ------- | ---------------------------------------- |
| rate    | number   | Rate of the exponential distribution. Must be greater than 0. The mean of the distribution is `1 / rate`. |

### Return value

A random sample from the distribution

### Description

Generates a random sample from an exponential distribution.

### Examples

#### Sample a value

```javascript
var rand_sample_exg = jsPsych.randomization.sampleExponential(0.01);
```

---

## jsPsych.randomization.sampleNormal

```javascript
jsPsych.randomization.sampleNormal(mean, standard_deviation)
```

### Parameters

| Parameter  | Type    | Description                              |
| ---------- | ------- | ---------------------------------------- |
| mean       | number   | Mean of the normal distribution |
| standard_deviation | number | Standard deviation of the normal distribution |


### Return value

A random sample from the distribution

### Description

Generates a random sample from a normal distribution.

### Examples

#### Sample a value

```javascript
var rand_sample_exg = jsPsych.randomization.sampleNormal(500, 250);
```

---

## jsPsych.randomization.sampleWithReplacement

```javascript
jsPsych.randomization.sampleWithReplacement(array, sampleSize, weights)
```

### Parameters

| Parameter  | Type    | Description                              |
| ---------- | ------- | ---------------------------------------- |
| array      | array   | The array of values to sample from       |
| sampleSize | numeric | The number of samples to draw            |
| weights    | array   | The relative weight of each element in `array`. This array is normalized, so the values do not need to sum to 1. The length must match the length of `array`. Weights can't be negative, and at least one must be greater than 0. Elements with a weight of 0 are never drawn. |

### Return value

An array containing the sample.

### Description

This method returns a sample drawn at random from a set of values with replacement. The relative probability of drawing each item can be controlled by specifying the `weights`.

This returns a shallow copy of the array, i.e. modifications to arrays/objects within this array will affect the original. If this is not desired, consider taking a [`deepCopy`](./jspsych-utils.md#jspsychutilsdeepcopy).

### Examples

#### Sample with equal probability

```javascript
var myArray = [1,2,3,4,5];
var sample = jsPsych.randomization.sampleWithReplacement(myArray, 10);
// output: sample = [3, 1, 2, 2, 5, 1, 4, 3, 1, 5];
```

#### Sample with unequal probability

```javascript
var myArray = [1,2,3,4,5];
var sample = jsPsych.randomization.sampleWithReplacement(myArray, 10, [6,1,1,1,1]);
// output: sample = [3, 4, 5, 1, 2, 1, 3, 1, 1, 1];
```

---

## jsPsych.randomization.sampleWithoutReplacement

```javascript
jsPsych.randomization.sampleWithoutReplacement(array, sampleSize)
```

### Parameters

| Parameter  | Type    | Description                        |
| ---------- | ------- | ---------------------------------- |
| array      | array   | The array of values to sample from |
| sampleSize | numeric | The number of samples to draw      |

### Return value

An array containing the sample.

### Description

This method returns a sample drawn at random from a set of values without replacement. The sample size must be less than or equal to the length of the array.

This returns a shallow copy of the array, i.e. modifications to arrays/objects within this array will affect the original. If this is not desired, consider taking a [`deepCopy`](./jspsych-utils.md#jspsychutilsdeepcopy).

### Examples

#### Sample without replacement

```javascript
var myArray = [1,2,3,4,5];
var sample = jsPsych.randomization.sampleWithoutReplacement(myArray, 2);
// output: sample = [3,2];
```

---

## jsPsych.randomization.setSeed

```javascript
jsPsych.randomization.setSeed(seed)
```

### Parameters

| Parameter | Type  | Description                    |
| --------- | ----- | ------------------------------ |
| seed      | string | A seed for the random number generator |

### Return value

Returns the seed value.

### Description

This function will override the behavior of `Math.random()` to produce a seedable pseudo random number generator.
It uses the [seedrandom package](https://www.npmjs.com/package/seedrandom). 
Note that calling `setSeed()` will change how `Math.random()` behaves for the entire document. 
If you have non-jsPsych components on the page that use `Math.random()` they will be affected.

Using `setSeed()` without passing in a seed (or with `null` or `undefined`) will generate a random seed.
The seed value will be returned from the function call, allowing you to save it in the data for the experiment if needed.

The same seed only produces the same random values as long as the version of jsPsych stays the same. New versions may use the random numbers differently.

*Warning: with a fixed seed, every participant gets the same "random" values. This includes condition assignments and IDs generated with [`randomID()`](#jspsychrandomizationrandomid).*

### Examples

#### Use a random seed and save to data

```javascript
const seed = jsPsych.randomization.setSeed();
jsPsych.data.addProperties({
	rng_seed: seed
});
```

#### Use your own seed

```javascript
jsPsych.randomization.setSeed("jspsych");
```

---

## jsPsych.randomization.shuffle

```javascript
jsPsych.randomization.shuffle(array)
```

### Parameters

| Parameter | Type  | Description                    |
| --------- | ----- | ------------------------------ |
| array     | array | The array of values to shuffle |

### Return value

Returns an array with the same elements as the input array in a random order.

### Description

A simple method for shuffling the order of an array.

This returns a shallow copy of the array, i.e. modifications to arrays/objects within this array will affect the original. If this is not desired, consider taking a [`deepCopy`](./jspsych-utils.md#jspsychutilsdeepcopy).

### Examples

#### Shuffle an array

```javascript
var myArray = [1,2,3,4,5];
var shuffledArray = jsPsych.randomization.shuffle(myArray);
// output: shuffledArray = [3,2,4,1,5]
```

---

## jsPsych.randomization.shuffleAlternateGroups

```javascript
jsPsych.randomization.shuffleAlternateGroups(groups, randomize_group_order)
```

### Parameters

| Parameter             | Type    | Description                              |
| --------------------- | ------- | ---------------------------------------- |
| groups                | array   | An array of arrays. Each inner array contains the elements of one group. |
| randomize_group_order | boolean | If `true`, the order in which the groups alternate is random. If `false` (the default), it is the order of `groups`. |

### Return value

An array in which the elements of the groups alternate.

### Description

Shuffles the elements of each group, and then takes one element from each group in turn. The order in which the groups alternate is the same throughout the array.

The groups should have the same length. If they don't, the alternation ends when the shortest group runs out. The remaining elements of the other groups are left out, and a warning is logged to the console.

### Examples

#### Alternate between two groups

```javascript
var faces = ['face1.jpg', 'face2.jpg', 'face3.jpg'];
var houses = ['house1.jpg', 'house2.jpg', 'house3.jpg'];
var order = jsPsych.randomization.shuffleAlternateGroups([faces, houses]);
// output: order = ['face2.jpg', 'house3.jpg', 'face1.jpg', 'house1.jpg', 'face3.jpg', 'house2.jpg']
```

---

## jsPsych.randomization.shuffleNoRepeats

```javascript
jsPsych.randomization.shuffleNoRepeats(array, equalityTest, max_attempts)
```

### Parameters

| Parameter    | Type     | Description                              |
| ------------ | -------- | ---------------------------------------- |
| array        | array    | The array of values to shuffle           |
| equalityTest | function | A function to use to evaluate the equality of neighbors in the array. The function should accept two parameters, which are the two elements to be tested. It should return `true` if they are equal and `false` if not. The first parameter is the element that would directly precede the second, so the function can also rule out neighbors in one order only. The default function, if none is specified, is to use the `===` operator. This will work for primitive values, but fail for Objects and Arrays. An example function is given below in the examples. |
| max_attempts | integer  | How many times to search for an order without repeats, each time starting from a new random order, before throwing an error. The default is 3. This only matters if `equalityTest` doesn't sort the elements into groups (see below). |

### Return value

Returns an array with the same elements as the input array in a random order, with no repeating neighbors.

### Description

Shuffle an array, ensuring that neighboring elements in the array are different.

If equality sorts the elements into groups, as with the default `equalityTest` or a test like "has the same color", then all orders without repeats are equally likely. With other tests, like "has the same color *or* the same word", the order is drawn with an algorithm that makes all orders without repeats approximately equally likely. In both cases, every order without repeats has a nonzero chance of being drawn. (As with any shuffling method, this assumes ideal random numbers. Arrays of more than about 30 elements can have more orders than the browser's random number generator can produce.)

The method either returns an order without repeats or throws an error. It never returns an order that has repeats, even if it runs out of attempts.

An error is thrown if there is no order without repeats, for example because more than half of the elements are equal. With tests that don't sort the elements into groups, an error is also thrown if no such order could be found. This is very unlikely unless the constraints are so tight that almost no valid orders exist. In that case, you can increase `max_attempts`, at the cost of a longer wait if there is no valid order.

`equalityTest` is called for every pair of elements, so it should be fast and always return the same result for the same elements. Shuffling takes milliseconds for arrays of a few hundred elements, but can take several seconds for arrays of 2,000 or more.

This returns a shallow copy of the array, i.e. modifications to arrays/objects within this array will affect the original. If this is not desired, consider taking a [`deepCopy`](./jspsych-utils.md#jspsychutilsdeepcopy).

### Examples

#### Basic example

```javascript
var myArray = [1,2,3,4,5,1,2,3,4,5,1,2,3,4,5];
var shuffledArray = jsPsych.randomization.shuffleNoRepeats(myArray);
// output: shuffledArray = [2, 3, 5, 1, 2, 4, 1, 5, 4, 1, 3, 5, 4, 3, 2]
```

#### Custom equalityTest

```javascript
var myObjects = [
  {color:"blue"},
	{color:"red"},
	{color:"yellow"},
	{color:"orange"}
];

var repeatedSet = jsPsych.randomization.repeat(myObjects,3);
var shuffled = jsPsych.randomization.shuffleNoRepeats(repeatedSet, function(a,b) { return a.color === b.color });

// console.log(JSON.stringify(shuffled))
// "[{"color":"red"},{"color":"yellow"},{"color":"blue"},{"color":"yellow"},{"color":"orange"},{"color":"red"},{"color":"yellow"},{"color":"orange"},{"color":"blue"},{"color":"orange"},{"color":"red"},{"color":"blue"}]"
```

---

## jsPsych.randomization.shuffleWithConstraints

```javascript
jsPsych.randomization.shuffleWithConstraints(array, constraints, max_attempts)
```

### Parameters

| Parameter    | Type    | Description                              |
| ------------ | ------- | ---------------------------------------- |
| array        | array   | The array of values to shuffle           |
| constraints  | array   | An array of objects, each of which is a rule that the order must follow. See below. |
| max_attempts | integer | How many times to search for a valid order, each time starting from a new random order, before throwing an error. The default is 3. |

Each constraint is an object with either `max_run` or `min_distance`:

| Property     | Type               | Description                              |
| ------------ | ------------------ | ---------------------------------------- |
| by           | string or function | What to compare. This is the name of a property of the elements, or a function that is called with an element and returns the value to compare. If it is left out, the elements themselves are compared. Values are compared like with `===`, and can't be objects or arrays. The constraint doesn't apply to elements for which the value is `null` or `undefined`. |
| max_run      | integer            | How many elements with the same value may directly follow each other. |
| min_distance | integer            | How many positions apart elements with the same value must at least be. With `2`, they can't be neighbors. With `4`, there must be at least three other elements between them. |

### Return value

Returns an array with the same elements as the input array in a random order that satisfies all constraints.

### Description

Shuffle an array while limiting how often the same value can be repeated, or how close together elements with the same value can be.

The order is drawn with an algorithm that makes all valid orders approximately equally likely. Every valid order has a nonzero chance of being drawn. (As with any shuffling method, this assumes ideal random numbers. Arrays of more than about 30 elements can have more orders than the browser's random number generator can produce.)

The method either returns an order that satisfies every constraint or throws an error. It never returns an order that breaks a constraint, even if it runs out of attempts.

An error is thrown if the constraints can't be satisfied, or if no valid order was found. This can happen if several constraints contradict each other, or if they are so strict that almost no valid orders exist.

This typically takes less than a fifth of a second for a few hundred elements, but can take a few seconds for constraints that are very hard to satisfy. If no valid order is found, it can take ten seconds or more until the error is thrown, depending on `max_attempts`. The page is unresponsive during this time, so test your constraints before collecting data.

To shuffle the trials of a timeline, you can use the [`shuffle-with-constraints` sampling method](../overview/timeline.md#shuffling-with-constraints) instead.

This returns a shallow copy of the array, i.e. modifications to arrays/objects within this array will affect the original. If this is not desired, consider taking a [`deepCopy`](./jspsych-utils.md#jspsychutilsdeepcopy).

### Examples

#### Limit how often a condition is repeated

```javascript
var trials = jsPsych.randomization.factorial({condition: ['congruent', 'incongruent'], side: ['left', 'right']}, 10);
var order = jsPsych.randomization.shuffleWithConstraints(trials, [
  { by: 'condition', max_run: 3 }
]);
```

#### Combine several constraints

```javascript
var trials = jsPsych.randomization.factorial({
  condition: ['congruent', 'incongruent'],
  word: ['red', 'green', 'blue', 'yellow', 'purple', 'orange', 'brown', 'pink']
}, 3);

// No more than three trials of the same condition in a row,
// and at least three other trials before a word is shown again
var order = jsPsych.randomization.shuffleWithConstraints(trials, [
  { by: 'condition', max_run: 3 },
  { by: 'word', min_distance: 4 }
]);
```

#### Spread out attention checks

```javascript
var regular_trials = jsPsych.randomization.repeat([{ stimulus: 'A' }, { stimulus: 'B' }], 50);
var check_trials = jsPsych.randomization.repeat([{ stimulus: 'Press X', is_attention_check: true }], 4);

// The constraint only applies to trials that have the property, so all others can be in any order
var order = jsPsych.randomization.shuffleWithConstraints([...regular_trials, ...check_trials], [
  { by: 'is_attention_check', min_distance: 20 }
]);
```
